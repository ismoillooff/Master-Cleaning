# Clean Master

Korporativ website — professional cleaning va outsourcing.
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · GSAP + ScrollTrigger · Lenis.

Tillar: **o'zbek** (`/uz`, default) va **rus** (`/ru`). `/` → `/uz`.

**3D yo'q.** Chuqurlik fotografiya, tipografika, qatlamli kompozitsiya, `clip-path` va parallax orqali beriladi.

---

## Ishga tushirish

```bash
npm install
cp .env.example .env.local     # keyin qiymatlarni to'ldiring
npm run dev                     # http://localhost:3000
```

| Buyruq | Vazifasi |
| --- | --- |
| `npm run dev` / `build` | Ishga tushirish / production build (avtomatik `assets` ni chaqiradi) |
| `npm run assets` | `public/images/` ni skanerlash va qaysi rasm bor-yo'qligini yangilash |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run visual-check` | Playwright bilan vizual/a11y tekshiruv |
| `npm run motion-qa` | Scroll xoreografiyasi QA (pastga qarang) |
| `npm run services-qa` | Xizmatlar sahifasi QA — 8 ta kenglik, H1, JSON-LD, anchor, FAQ, forma |
| `npm run marquee-qa` | Hamkorlar marqueesi QA — uzilishsiz sikl, qator pauzasi, tooltip |
| `npm run partner-assets` | Hamkor logotiplarini piksel bo'yicha audit qilish |
| `npm run build:strict` | Deploy uchun build — soxta hamkor namunalari yoqiq bo'lsa, to'xtaydi |

---

## Sahifalar

| Yo'l | Fayl |
| --- | --- |
| `/uz`, `/ru` | [`src/app/[locale]/page.tsx`](src/app/[locale]/page.tsx) |
| `/uz/xizmatlar`, `/ru/xizmatlar` | [`src/app/[locale]/xizmatlar/page.tsx`](src/app/[locale]/xizmatlar/page.tsx) |

Xizmatlar sahifasining kontenti ikkiga bo'lingan:

- **Struktura** — [`src/content/services.ts`](src/content/services.ts): slug, tartib raqami,
  anchor, rasm sloti va har bir xizmat qaysi layout bilan aytilishi.
- **Matn** — `uz.ts` / `ru.ts` ichidagi `servicesPage`, bir xil `ServiceKey` bo'yicha.
  `ru` TypeScript darajasida `uz` ga tekshiriladi, shuning uchun xizmat faqat
  bitta tilda mavjud bo'lib qololmaydi.

Keyinchalik `/xizmatlar/<slug>` sahifalarini qo'shish uchun yangi kontent
modeli kerak emas — `SERVICES` dagi `slug` allaqachon tayyor.

---

## 📸 RASMLAR — eng muhim qadam

Sayt fotografiya ustiga qurilgan. Hozir rasm fayllari yo'q, shuning uchun har bir kadr **"Foto tayyorlanmoqda"** holatida turibdi va kerakli fayl nomini o'zi ko'rsatib turadi.

### Nima qilish kerak

1. [`IMAGE-BRIEF.md`](IMAGE-BRIEF.md) ni oching — u yerda **24 ta rasm** aniq belgilangan: fayl nomi, o'lcham, qayerda ishlatilishi va qanday kesilishi (crop).
2. Rasmlarni tayyorlang (real foto afzal) va `public/images/` ga **aynan o'sha nomlar bilan** tashlang.
3. `npm run dev` yoki `npm run build` — tamom.

Generatsiya qilish kerak bo'lsa — [`photo-generet.md`](photo-generet.md) da har bir rasm uchun tayyor, o'zi yetarli prompt bor (AI agentga to'g'ridan-to'g'ri berish uchun).

**Kodga tegish shart emas.** Build oldidan `scripts/scan-assets.mjs` papkani skanerlaydi va topilgan fayllarni saytga ulaydi. Har safar nechta rasm topilgani terminalda ko'rinadi:

```
[assets] 0/25 image slots resolved — missing: service-general, service-facade, ...
```

Batch 1 (9 ta) — bosh sahifa uchun yetarli · Batch 2 (4 ta) — xizmatlar sahifasi · Batch 3 (10 ta) — Before/After juftliklari · `project-2` ixtiyoriy.

> Manifestdagi `hero` sloti endi **ishlatilmaydi** — hero video posteriga o'tgan. `hero.jpg` generatsiya qilish shart emas; slotni `images.ts` dan olib tashlash mumkin.

Rasm ro'yxati va o'lchamlar: [`src/content/images.ts`](src/content/images.ts).

> `public/images/hero-poster.jpg` bundan mustasno — u hero videosining 0-kadridan olingan va videoga bog'langan. Video almashtirilsa, poster ham qayta olinishi kerak (pastga qarang).

---

## 🎬 HERO VIDEOSI — manba holati

Hero `https://www.clean-master.uz/cleanmaster.mp4` ni ishlatadi. Fayl tekshirildi:

| | |
|---|---|
| O'lcham | **720 × 1280 (vertikal, 9:16)** |
| Davomiylik | 55.14 s · 30 fps |
| Kodek | H.264 High@3.1 + AAC stereo 44.1 kHz |
| Hajmi | **17.4 MB** (~2.6 Mbit/s) |
| Faststart | Ha (`moov` `mdat` dan oldin) |
| Keyframe | 55 soniyada atigi 12 ta |

Sayt shu manba bilan to'liq ishlaydi. Lekin **uchta muammo bor** — hech biri jimgina "tuzatilmadi", chunki manbani almashtirish qarori sizniki:

**1. Hajmi taxminan 2 barobar katta.** 720p vertikal video uchun 2.6 Mbit/s juda yuqori; ~1.2–1.5 Mbit/s yetarli. Har bir tashrifchi ~17.4 MB yuklaydi. Poster (60 KB AVIF) hero'ni darhol to'liq ko'rsatgani uchun bu sahifa tezligiga ta'sir qilmaydi, ammo trafik qimmat.

**2. Video vertikal, hero esa oxirida gorizontal to'liq ekranga chiqadi.** Boshlang'ich holatda (o'ng tomondagi kadr) video deyarli o'z o'lchamida va juda tiniq. To'liq ekranda esa 720px kenglik 1440–1920px ga cho'ziladi va markaziy gorizontal tasma ko'rinadi — tasvir yumshoqroq bo'ladi. Mobil qurilmada aksincha: vertikal video vertikal ekranga mukammal tushadi.

**3. Loop chokini ko'rish mumkin.** Oxirgi kadr — qorong'i, ho'l granit; birinchi kadr — yorug', sariq g'isht. Loop qaytganda keskin o'tish seziladi.

### Tavsiya (ixtiyoriy, lekin foydali)

Gorizontal (16:9) va yuqori bitrate'li asl nusxa bo'lsa — eng yaxshi yechim o'sha. Bo'lmasa, mavjud fayldan optimallashtirilgan variantlar:

```bash
# Desktop: ovozsiz (baribir muted), 1.4 Mbit/s, tez-tez keyframe
ffmpeg -i cleanmaster.mp4 -an -c:v libx264 -profile:v high -crf 24 \
  -maxrate 1.6M -bufsize 3M -g 60 -movflags +faststart cleanmaster-1080.mp4

# Mobil: kichikroq
ffmpeg -i cleanmaster.mp4 -an -vf scale=540:-2 -c:v libx264 -crf 26 \
  -g 60 -movflags +faststart cleanmaster-540.mp4
```

`-an` audio yo'lini olib tashlaydi — video har doim `muted`, ya'ni AAC yo'li bekorga ~0.7 MB. Loop uchun oxirini boshiga o'xshash kadrda tugatish (yoki qisqartirish) kifoya.

Manba manzili bitta joyda: [`src/components/media/HeroMedia.tsx`](src/components/media/HeroMedia.tsx) → `HERO_VIDEO_SRC`. Yangi video qo'yilsa, posterni ham 0-kadridan qayta oling, aks holda crossfade paytida sakrash ko'rinadi.

---

## ⚠️ Ishga tushirishdan oldin to'ldirilishi shart

### 1. Kompaniya ma'lumotlari — [`src/content/company.ts`](src/content/company.ts)

Bitta fayl header, footer, CTA, JSON-LD va OG-rasmni boshqaradi: `siteUrl`, telefonlar, email, manzil, `geo`, Telegram/Instagram. Hozir placeholder.

Manzil matni har ikkala tilda alohida: `footer.addressLine`.

### 2. Kontakt formasi — Telegram

`.env.local` ga `TELEGRAM_BOT_TOKEN` va `TELEGRAM_CHAT_ID`. Ular bo'lmasa `/api/lead` **503 qaytaradi** va forma xatolik holatini telefon raqami bilan ko'rsatadi — sozlanmagan forma so'rovni jimgina yo'qotmasligi uchun.

Forma yuboradi: ism, telefon, obyekt turi, taxminiy maydon, kerakli xizmat.

### 3. Logo

Inline SVG — [`src/components/brand/LogoMark.tsx`](src/components/brand/LogoMark.tsx). Rasmiy faylni `public/brand/logo.svg` ga qo'yib, `<svg>` ni `next/image` ga almashtiring.

### 4. Bajarilgan loyihalar bo'limi — hozir o'chirilgan

[`src/content/uz.ts`](src/content/uz.ts) da `projects.items` **bo'sh** va shuning uchun bo'lim umuman render qilinmaydi.

Bu ataylab: real maydon, muddat va jamoa hajmi — saytning eng kuchli ishonch signali, va ularni **o'ylab topish** eng tez yo'qotadigan narsa. Bo'lim to'liq yozilgan va kutyapti — real loyihalarni qo'shsangiz o'zi paydo bo'ladi:

```ts
projects: {
  items: [
    { type: "Biznes markazi", service: "Remontdan keyingi tozalash",
      area: "12 500 m²", duration: "3 kun", team: "45 kishi" },
  ],
}
```

`area`, `duration`, `team` — ixtiyoriy; bo'lmasa shunchaki ko'rsatilmaydi. `ru.ts` da ham qo'shing.

---

## Sahifa tuzilishi va motion ritmi

Har bir bo'limning o'z vazifasi va o'z harakat xarakteri bor — qo'shni ikkita bo'lim hech qachon bir xil harakatlanmaydi.

| # | Bo'lim | Motion |
| --- | --- | --- |
| 1 | Hero | Kinematik: `clip-path` kadr kengayishi + doira siljishi + matn chiqishi |
| 2 | Trust | Minimal: faqat count-up va yengil reveal |
| 3 | Services (7) | Chap/o'ng editorial reveal, har qatorda boshqacha |
| 4 | Showcase | Sticky kadr + clip almashinuv (mobil: stacked) |
| 5 | Before/After | Interaktiv slayder |
| 6 | Large scale | Kadr to'liq kenglikka ochiladi, foto 1.06 → 1 |
| 7 | Outsourcing | Qorong'i, scroll bilan rang o'tishi |
| 8 | Industries | Tipografik satrlar turli tezlikda siljiydi |
| 9 | Process | Progress chizig'i to'lishi |
| 10 | Equipment | Parallax qatlamlar |
| 11 | Why | Statik editorial matritsa |
| 12 | Projects | (bo'sh — yuqoriga qarang) |
| 13 | Final CTA | Ko'k maydon kontent kengligidan to'liq ekranga ochiladi |

### Xizmatlar sahifasi (`/xizmatlar`)

Yetti xizmat — yetti bir xil karta emas. Har biriga o'zi isbotlashi kerak
bo'lgan narsaga mos shakl berilgan, va qo'shni ikkita bo'lim hech qachon bir
xil ko'rinmaydi.

| # | Bo'lim | Layout | Motion |
| --- | --- | --- | --- |
| 1 | Hero | Editorial sarlavha + keng kadr | MEDIUM |
| 2 | Xizmatlar indeksi | Raqamli ro'yxat (anchor navigatsiya) | HIGH — sochilib, tekislanadi |
| 3 | General cleaning | Foto + ketma-ket ochiluvchi ro'yxat | MEDIUM |
| 4 | Remontdan keyin | Split — chegara chapga siljiydi | MEDIUM-HIGH |
| 5 | Fasad va oyna | Sticky matn + baland foto | HIGH — sahifadagi yagona "pin" |
| 6 | Granit va marmar | Raqamlangan ishlov bosqichlari | MEDIUM |
| 7 | Pol qoplamalari | Triptix — uch kadr tekislanadi | MEDIUM |
| 8 | Topshirishga tayyorlash | Checklist, eng tinch bo'lim | MEDIUM |
| 9 | Outsourcing | Qorong'i maydon, qarama-qarshi qatorlar | HIGH |
| 10 | Ish standarti | Matritsa | LOW |
| 11 | Ish jarayoni | Bosh sahifadagi bilan bir xil komponent | MEDIUM |
| 12 | Obyekt turlari | Tipografik ro'yxat | LOW |
| 13 | Before/After | Bosh sahifadagi slayder, boshqa sarlavha bilan | LOW |
| 14 | FAQ | Akkordeon | LOW |
| 15 | Final CTA | Ko'k maydon pastdan ko'tariladi | MEDIUM-HIGH |

Ikkita narsa ataylab **takrorlanmaydi**: slayder faqat 13-bo'limda (marmar
bo'limida ikkinchisi qurilmagan), va bosh sahifadagi to'liq ekranli CTA
takrorlanmaydi — bu yerdagi ko'k maydon teskari yo'nalishda, pastdan
ko'tariladi.

Sertifikat, ISO, mukofot yoki reyting **yo'q** — hech kim tasdiqlamagan.
Ularning o'rnida real operatsion tartib (10-bo'lim) turadi.

Hero ko'k doira bilan boshlanadi, CTA ko'k maydon bilan tugaydi — sayt vizual jihatdan yopiladi.

---

## Arxitektura

```
src/
  app/
    [locale]/            root layout (html lang), page, opengraph-image
    api/lead/            kontakt formasi endpoint'i
    globals.css          DESIGN SYSTEM — ranglar, tipografika, grid, motion tokenlari
    sitemap.ts robots.ts
  components/
    brand/               LogoMark, BrandCircle (tekis 2D, 3D emas)
    media/               Figure — saytga rasm kiradigan yagona joy
    layout/              Navbar, Footer
    motion/              SmoothScroll (Lenis), Reveal, RevealLines
    sections/            13 ta bo'lim
    seo/                 JSON-LD
    ui/                  Button, SectionHead, Counter, Magnetic
  content/               uz.ts · ru.ts · company.ts · images.ts  ← barcha matn va rasm
  lib/                   motion tokenlari, cx, scroll-lock
scripts/
  scan-assets.mjs        build oldidan public/images ni skanerlaydi
  visual-check.mjs       Playwright tekshiruvi
```

**Kontent kodda emas.** `ru.ts` TypeScript darajasida `uz.ts` shakliga majburlangan — bir tilda maydon qo'shsangiz, ikkinchisi build'ni yiqitadi.

### Design system

`src/app/globals.css` — yagona manba. Muhim qoida: **rang tipografika klasslariga qotirilmagan.** `.t-lead` faqat o'lcham va ritm beradi; rangni har bir sirt o'zi belgilaydi. Shuning uchun ko'k va qora bo'limlarda matn o'qiladi.

Klasslar `@layer components` ichida — istalgan Tailwind utility ularni bosib o'tadi.

Yashil (`#30D158`) — ikkinchi brend rangi emas: faqat status nuqtasi, check va tasdiq uchun.

### Motion

- **Lenis** smooth scroll, GSAP ticker orqali (bitta rAF loop).
- Faqat `transform`, `opacity` va `clip-path` animatsiya qilinadi — layout hech qachon.
- Reveal lug'ati qat'iy: `up · left · right · scale · fade · clip`. Bo'limlar shu ro'yxatdan tanlaydi, o'zi effekt o'ylab topmaydi.
- Har animatsiya `gsap.matchMedia()` ichida: desktop / mobil / `prefers-reduced-motion` alohida.
- `useGSAP` barcha timeline va ScrollTrigger'larni unmount'da tozalaydi.
- Kontent HTML'da ko'rinadigan holatda; `.motion-ready` klassi faqat JS motion yoqilganini tasdiqlagach qo'shiladi — JS o'chiq yoki reduced-motion foydalanuvchi bo'sh sahifa ko'rmaydi.

---

## Vizual tekshiruv

```bash
npm run build && npm start
BASE=http://localhost:3000 npm run visual-check
```

360 / 390 / 768 / 1440 / 1920 px da tekshiradi: gorizontal overflow, console xatolar, scroll tugagach barcha reveal elementlari ko'rinishi, ko'k/qora fonda o'qilmaydigan matn, `prefers-reduced-motion`, va `/ru`. Screenshot'lar `.visual/` ga tushadi.

### Motion QA

```bash
BASE=http://localhost:3000 npm run motion-qa
```

Scroll xoreografiyasi faqat sahifa boshidan qaralganda ko'rinmaydigan usullarda buziladi. Skript aynan shularni tekshiradi:

- **Teskari scroll** — pastga tushib qaytganda hero holati tiklanadimi (qotib qolmaydimi)
- **Resize** — 1440 → 1024 → 768 → 1440 da overflow yo'qmi va triggerlar qayta o'lchanadimi
- **Sahifa o'rtasidan yuklash** — 35% / 60% / 85% chuqurlikka tushganda kontent ko'rinmay qolmaydimi
- **Reduced-motion** — butun sahifa yakuniy holatda ko'rinadimi

> Bu tekshiruv haqiqiy bug topdi: Lenis scroll'ni boshqargani uchun brauzerning scroll tiklashi ScrollTrigger'ga yetib bormasdi va sahifa o'rtasidan yuklanganda bo'limlar ko'rinmay qolardi. `SmoothScroll` endi native `scroll` hodisasini ham tinglaydi.

---

## Deploy

Statik prerender (`/uz`, `/ru`) + bitta dynamic endpoint (`/api/lead`). Vercel'da qo'shimcha sozlashsiz ishlaydi.

Deploydan oldin: rasmlarni qo'shing, `siteUrl` ni yangilang, `.env` ni to'ldiring, Search Console'ga `/sitemap.xml` ni bering.

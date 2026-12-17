# Clean Master — Rasmlar bo'yicha to'liq topshiriq

Bu hujjat saytga kerak bo'lgan **barcha rasmlarni** belgilaydi: qaysi fayl nomi, qanday
o'lcham, qaysi bo'limda, qanday kesiladi (crop) va nima tasvirlanishi kerak.

Hujjat kod bo'yicha tekshirilgan — quyidagi ro'yxat `src/content/images.ts` dagi
slot'lar va ularning komponentlardagi haqiqiy ishlatilishiga aynan mos.

---

## 1. ISHLASH TARTIBI — buni birinchi o'qing

1. Rasmni tayyorlang.
2. `public/images/` papkasiga **aynan jadvaldagi nom bilan** tashlang.
3. Tamom. Kodga tegish **shart emas**.

`npm run dev` yoki `npm run build` ishga tushganda `scripts/scan-assets.mjs` papkani
skanerlaydi va topilgan fayllarni saytga ulaydi. Terminalda ko'rinadi:

```
[assets] 9/24 image slots resolved — missing: project-1, ba-facade-before, ...
```

**Qabul qilinadigan formatlar:** `.jpg` · `.jpeg` · `.webp` · `.avif` · `.png`

Fayl nomi kengaytmasiz slot nomiga teng bo'lishi kifoya — ya'ni `service-general.jpg`,
`service-general.webp` va `service-general.avif` ning uchalasi ham ishlaydi.
**Tavsiya: `.jpg`, sifat ~85.** Next.js qolganini (AVIF/WebP, o'lchamlar) o'zi qiladi,
shuning uchun oldindan siqish shart emas — aksincha, sifatli manba yaxshiroq.

**Muhim:** jadvaldagi piksel o'lchamlari **majburiy**. Ular `images.ts` da qayd etilgan
va brauzer rasm yuklanmasdan oldin joyni shu raqamlar bo'yicha band qiladi. Boshqa
o'lcham bersangiz sahifa rasm kelganda sakraydi (layout shift).

---

## 2. TEGMANG — bu ikkitasi allaqachon hal qilingan

| Fayl | Holat |
|---|---|
| `public/images/hero-poster.jpg` | ✅ Mavjud. Hero videosining 0-kadridan olingan. **Qayta generatsiya qilmang** — u videoga bog'langan; boshqa rasm qo'ysangiz video ishga tushganda sakrash ko'rinadi. |
| `public/images/partners/` | ⚠️ Bu **haqiqiy hamkor logotiplari** uchun. Generatsiya qilinmaydi. Qoidalar `src/content/partners.ts` faylining boshida yozilgan. |

---

## 3. UMUMIY ART DIRECTION — har bir promptga qo'shiladi

Sayt uslubi: **"Measured Precision"** — arxitektura/muhandislik hujjati tili.
Toza, korporativ, premium. Reklama bannerи emas.

Har bir promptga quyidagilar qo'shilsin:

```
professional documentary photography, real commercial cleaning work in Tashkent
Uzbekistan, natural daylight, neutral white balance, calm restrained colour,
subtle cool-grey and warm-beige palette, no heavy colour grading, no HDR look,
sharp architectural lines, realistic materials, shot on 35mm or 50mm lens,
shallow-to-medium depth of field, no text overlays, no logos, no watermarks,
no lens flare, no fisheye, photorealistic
```

**QAT'IY TAQIQ:**

- ❌ Odamlarning yuzi yaqindan (portret) — bu xodimlar fotosi emas, ish jarayoni fotosi
- ❌ Stock-photo qiyofasi: sun'iy tabassum, kameraga qarab turgan model, bosh barmoq
- ❌ Yorqin sariq/yashil rezina qo'lqop, plastik chelak — "uy tozalash" klişesi
- ❌ Ko'k neon, gradient fon, 3D render, illyustratsiya
- ❌ Kadrda matn, brend nomi, logotip
- ❌ Juda keng burchak (fisheye) yoki qiyshaygan gorizont

**BO'LISHI KERAK:**

- ✅ Ish kiyimidagi xodimlar (to'q ko'k / qora ish kiyimi), yuzi ko'rinmasa ham bo'ladi
- ✅ Professional uskuna: pol yuvish mashinasi, yuqori bosimli apparat, sanoat alpinizmi jihozi
- ✅ Yirik tijorat obyekti: biznes markaz, zavod, mehmonxona, savdo majmuasi
- ✅ Real material: keramogranit, marmar, granit, shisha fasad, alyukobond, beton

---

## 4. TO'LIQ RO'YXAT — 24 ta rasm

### 4.1 BATCH 1 — Bosh sahifa uchun minimum (9 ta)

Bularsiz bosh sahifa "Foto tayyorlanmoqda" holatida turadi.

| # | Fayl nomi | O'lcham | Qayerda | **Crop ogohlantirishi** |
|---|---|---|---|---|
| 1 | `service-general.jpg` | 1600×1200 | Xizmatlar gridi, Showcase | Gridda **baland panelga** (`h-full`, ~3:4) kesiladi — syujet markaziy **vertikal** tasmada bo'lsin |
| 2 | `service-post-construction.jpg` | 1600×1200 | Xizmatlar gridi, Showcase | 4:3 — xavfsiz |
| 3 | `service-facade.jpg` | **1200×1600** (tik) | Xizmatlar gridi, Showcase | ⚠️ Tik fayl, lekin **ikkala joyda ham 4:3 gorizontalga kesiladi** — tepa va past qattiq kesiladi. Syujet markaziy **gorizontal** tasmada bo'lishi shart |
| 4 | `service-marble.jpg` | 1600×1200 | Xizmatlar gridi, Showcase | ⚠️ Gorizontal fayl, lekin gridda **3:4 tikka kesiladi** — chap va o'ng qattiq kesiladi. Syujet markaziy **vertikal** tasmada bo'lsin |
| 5 | `service-floors.jpg` | 1600×1200 | Xizmatlar gridi (16:10), Showcase, **Uskunalar** | Uskunalarda **kvadratga (1:1) kesiladi** — chap/o'ng chetlarga muhim narsa qo'ymang |
| 6 | `service-outsourcing.jpg` | 1920×1080 | Outsourcing bo'limi | Desktopda **21:9 ga kesiladi** — odamlar **markaziy gorizontal tasmada** bo'lishi shart, aks holda boshi kesiladi |
| 7 | `equipment-main.jpg` | 1600×1200 | Uskunalar (asosiy) | 4:3 — xavfsiz |
| 8 | `equipment-detail.jpg` | **1200×1200** (kvadrat) | Uskunalar (detal) | 1:1 — xavfsiz |
| 9 | `project-1.jpg` | 2400×1350 | "Katta obyekt" bo'limi | **Ikki xil kesiladi**: desktop 21:9, mobil 4:5. Syujet markazda, chetlarda muhim detal bo'lmasin |

### 4.2 BATCH 2 — Xizmatlar sahifasi (4 ta)

`/uz/xizmatlar` sahifasi uchun.

| # | Fayl nomi | O'lcham | Qayerda |
|---|---|---|---|
| 10 | `services-hero.jpg` | 2400×1600 | Xizmatlar sahifasi hero |
| 11 | `service-facade-tall.jpg` | **1200×1800** (tik) | Fasad xizmati bloki |
| 12 | `service-construction.jpg` | 1600×1200 | Qurilish obyektlari bloki |
| 13 | `service-outsourcing-team.jpg` | 1920×1080 | Outsourcing bloki |

### 4.3 BATCH 3 — Before / After juftliklari (10 ta = 5 juft)

⚠️ **Bu eng qiyin va eng muhim qism. Alohida qoidani o'qing (5-bo'lim).**

| # | Juft | Fayl nomlari | O'lcham |
|---|---|---|---|
| 14–15 | Remontdan keyin | `ba-post-construction-before.jpg` · `ba-post-construction-after.jpg` | 1920×1080 |
| 16–17 | Fasad | `ba-facade-before.jpg` · `ba-facade-after.jpg` | 1920×1080 |
| 18–19 | Marmar | `ba-marble-before.jpg` · `ba-marble-after.jpg` | 1920×1080 |
| 20–21 | Pol | `ba-floor-before.jpg` · `ba-floor-after.jpg` | 1920×1080 |
| 22–23 | General cleaning | `ba-general-before.jpg` · `ba-general-after.jpg` | 1920×1080 |

### 4.4 BATCH 4 — Biz haqimizda sahifasi (2 ta)

`/uz/biz-haqimizda` sahifasi uchun. **Faqat ikkita** — bu sahifadagi qolgan olti
kadr allaqachon mavjud fayllarni qayta ishlatadi (outsourcing jamoasi, uskuna detali,
general cleaning, project-1). Ularning yaqin nusxasini buyurtma qilish fotokutubxonani
bitta s'yomkaga o'xshamay qoladigan qiladi.

| # | Fayl nomi | O'lcham | Qayerda |
|---|---|---|---|
| 25 | `about-hero.jpg` | 2400×1600 | About hero — o'ng tomondagi baland panel |
| 26 | `about-control.jpg` | **1200×1600** (tik) | Nazorat bo'limi — qorong'i fonda sticky kadr |

### 4.5 Ixtiyoriy (1 ta)

| # | Fayl nomi | O'lcham | Izoh |
|---|---|---|---|
| 24 | `project-2.jpg` | 2400×1350 | Faqat "Loyihalar" bo'limiga real ma'lumot qo'shilganda kerak bo'ladi. Hozir bo'lim umuman render qilinmaydi. |

---

## 5. BEFORE / AFTER — QAT'IY QOIDA

Bu juftliklar saytdagi eng kuchli ishonch dalili, shuning uchun ular **texnik jihatdan
juft** bo'lishi shart. Slayder ikkala rasmni bir-birining ustiga qo'yadi va o'rtasidan
kesib ko'rsatadi.

**Har bir juft uchun:**

1. **Aynan bir xil rakurs** — kamera bir millimetr ham siljimagan
2. **Aynan bir xil kadrlash** — bir xil fokus masofasi, bir xil balandlik
3. **Aynan bir xil yorug'lik** — bir xil vaqt, bir xil ob-havo
4. **Faqat tozalik darajasi farq qiladi** — boshqa hech narsa

Amaliy usul: **avval `after` ni generatsiya qiling**, keyin o'sha rasmni kirish sifatida
berib faqat iflosllik qo'shing (`image-to-image`, past denoise). Teskarisi emas —
toza holatdan iflos holatga o'tish osonroq va rakurs saqlanadi.

❌ Ikkita mustaqil rasm generatsiya qilmang. Rakurs bir oz farq qilsa ham slayder
buzilgan ko'rinadi — foydalanuvchi "bu ikki xil joy" deb tushunadi va ishonch yo'qoladi.

---

## 6. HAR BIR RASM UCHUN PROMPT

Har bir promptga 3-bo'limdagi umumiy qism qo'shilsin.

### Batch 1

**1. `service-general.jpg`** — 1600×1200 · ⚠️ gridda baland panelga kesiladi
> Interior of a modern office floor in a business centre being deep-cleaned. A worker
> in dark navy uniform operating a professional walk-behind floor scrubbing machine on
> large-format porcelain tile. Glass partitions and desks in the background, slightly
> out of focus. Wide daylight from a window wall. Wet clean floor reflecting the light.
> **NOTE:** this is the largest panel in the services grid and is cropped to a TALL box
> there (roughly 3:4). Keep the worker and machine within the **central vertical band**.

**2. `service-post-construction.jpg`** — 1600×1200
> A newly finished commercial interior being cleaned after construction. Bare concrete
> and fresh plaster, protective film partly removed from a window, construction dust
> visible on one side and a cleaned section on the other. A worker in dark uniform and
> dust mask wiping a window frame. Cool daylight, unfinished-building atmosphere.

**3. `service-facade.jpg`** — **1200×1600 (tik fayl)** · ⚠️ **4:3 gorizontalga kesiladi**
> Vertical composition looking up a high-rise glass and aluminium composite facade.
> An industrial rope-access technician suspended on ropes cleaning the glass, seen from
> the side against the building. Sky reflected in the glass.
> **CRITICAL:** the file is portrait but the site crops it to a 4:3 LANDSCAPE box in
> both places it appears — the top and bottom of the image are cut away. Place the
> technician and the key facade detail inside the **central horizontal band** (roughly
> the middle 55% of the height). Nothing important in the top or bottom quarter.

**4. `service-marble.jpg`** — 1600×1200 · ⚠️ **3:4 tikka kesiladi**
> Marble floor restoration in a corporate lobby. A worker operating a heavy rotary
> polishing machine on light natural marble. Half the floor already polished and
> mirror-reflective, half still dull. Warm indirect lobby lighting, columns behind.
> **CRITICAL:** the file is landscape but the services grid crops it to a 3:4 PORTRAIT
> panel — the left and right sides are cut away. Place the worker and the machine inside
> the **central vertical band** (roughly the middle 55% of the width).

**5. `service-floors.jpg`** — 1600×1200 · ⚠️ kvadratga ham kesiladi
> Industrial floor being machine-scrubbed in a large warehouse or production hall.
> Epoxy or polished concrete floor, ride-on or walk-behind scrubber, long perspective
> lines receding into the hall. Keep the machine and operator **centred** — the image is
> also cropped to a square elsewhere on the site.

**6. `service-outsourcing.jpg`** — 1920×1080 · ⚠️ 21:9 ga kesiladi
> A team of five to seven cleaning staff in matching dark navy uniforms at the start of
> a shift inside a large commercial building, a supervisor with a clipboard briefing
> them. Seen from a respectful distance, faces not prominent. **All people must sit
> inside the central horizontal band of the frame** — the top and bottom thirds are cut
> off on desktop.

**7. `equipment-main.jpg`** — 1600×1200
> A set of professional cleaning equipment arranged in a clean utility area: floor
> scrubbing machine, high-pressure washer, extraction vacuum, labelled chemical
> canisters on a shelf. Orderly, industrial, well-maintained. Neutral grey and dark
> navy machinery. Documentary product-in-context feel, not a catalogue shot.

**8. `equipment-detail.jpg`** — **1200×1200 (kvadrat)**
> Close detail of the working head of a professional floor scrubbing machine — brush
> disc, squeegee, water line. Shallow depth of field, industrial materials, clean and
> maintained. Square composition, subject centred.

**9. `project-1.jpg`** — 2400×1350 · ⚠️ 21:9 va 4:5 — ikkalasi ham
> Wide exterior view of a large modern business centre in Tashkent at daytime, glass
> and stone facade, with a small cleaning team and equipment visible at ground level.
> Architectural photography, straight verticals, calm sky. Composition must survive both
> an ultra-wide 21:9 crop and a tall 4:5 crop — **keep the key subject in the middle**
> and leave the outer edges free of critical detail.

### Batch 2 — Xizmatlar sahifasi

**10. `services-hero.jpg`** — 2400×1600
> Wide establishing shot of a professional cleaning team working across a large modern
> commercial interior — an atrium or lobby. Several activities at once: floor machine,
> glass cleaning, surface wiping. Sense of scale and coordination. Daylight from above.

**11. `service-facade-tall.jpg`** — **1200×1800 (tik format)**
> Tall vertical shot of a glass tower facade with two rope-access technicians at
> different heights, both cleaning. Strong vertical rhythm of the mullions. Building
> fills the frame; sky only at the very top.

**12. `service-construction.jpg`** — 1600×1200
> A large construction site nearing completion being cleaned — a commercial building
> with scaffolding partly removed. Workers in dark uniforms and hard hats clearing
> construction debris and dust from a finished entrance area. Overcast daylight.

**13. `service-outsourcing-team.jpg`** — 1920×1080
> A large outsourced cleaning crew — ten or more people in matching dark navy uniforms —
> lined up or dispersing across the floor of a big facility at shift start. Conveys
> scale of staffing. Faces not prominent, seen from a distance.

### Batch 4 — Biz haqimizda sahifasi

**25. `about-hero.jpg`** — 2400×1600 · ⚠️ desktopda baland panel bo'lib kesiladi
> A cleaning team starting a shift on an office floor of a modern business centre in
> Central Asia. Three or four people in matching dark navy uniforms unloading a trolley
> and preparing equipment; one is checking a sheet. Candid, mid-action, nobody looking
> at the camera. Natural daylight from a window wall. Documentary commercial style.
>
> **Kompozitsiya:** desktopda kadr taxminan **3:4 tik panel**ga kesiladi, mobilda esa
> 4:3 gorizontal tasmaga. Shuning uchun syujet **markaziy vertikal ustunda** bo'lsin;
> chap va o'ng chetlarga muhim detal qo'ymang.

**26. `about-control.jpg`** — **1200×1600 (tik format)**
> A supervisor inspecting finished work on a commercial object — standing, holding a
> clipboard or tablet, looking at a cleaned floor or glass surface. One cleaning worker
> visible slightly behind, still working. Both in dark navy uniforms. The supervisor is
> assessing, not posing. Natural interior light, calm, professional.
>
> **Kompozitsiya:** tik kadr, qorong'i (`#07101B`) fonda ko'rsatiladi — shuning uchun
> kadrning umumiy toni **o'rta yoki quyuq** bo'lgani ma'qul; oq-yorqin overexposed
> kadr qorong'i bo'limdan «yorib» chiqadi.

### Batch 3 — Before / After

Har bir juft uchun: **avval `after`, keyin undan `before`.**

**14–15. Remontdan keyin** — 1920×1080
> AFTER: A freshly completed commercial interior, fully cleaned and ready to hand over.
> Spotless porcelain floor, clear glass, no dust, protective films removed.
> BEFORE: *the exact same frame*, now covered in construction dust — cement and plaster
> residue on the floor, paint spots, protective film still on the windows, debris in a
> corner. Camera, lens and lighting identical.

**16–17. Fasad** — 1920×1080
> AFTER: A section of a glass and stone building facade, freshly washed — clear glass,
> clean stone, sky reflecting cleanly.
> BEFORE: *the same facade, same angle*, dirty — dust film on the glass, water streaks,
> grey grime in the stone joints.

**18–19. Marmar** — 1920×1080
> AFTER: A polished marble floor in a lobby, mirror-reflective, even sheen.
> BEFORE: *the same floor, same angle*, dull and scratched, traffic-worn matte patches,
> grey haze, visible scuffing.

**20–21. Pol** — 1920×1080
> AFTER: An industrial epoxy or porcelain floor after machine deep-cleaning, uniform
> clean surface, no marks.
> BEFORE: *the same floor, same angle*, with black tyre marks, ground-in dirt in the
> joints, dull patches.

**22–23. General cleaning** — 1920×1080
> AFTER: An office floor after a full clean — clean carpet or tile, tidy desks, clear
> glass partitions, empty bins.
> BEFORE: *the same office, same angle*, untidy — dusty surfaces, marks on the glass,
> full bins, stained flooring.

---

## 7. HALOL OGOHLANTIRISH

Loyihaning o'z tamoyili — o'ylab topilgan ishonch signalini ko'rsatmaslik. Shuning uchun:

- **Before/After** va **project-1 / project-2** — bular «biz bu ishni bajardik» degan
  da'vo. Generatsiya qilingan rasm bilan ular texnik jihatdan ishlaydi, lekin **haqiqiy
  obyekt fotosi bo'lsa ancha kuchli** va huquqiy jihatdan xavfsiz.
- Agar real foto olish imkoni bo'lsa — shu ikki guruhni birinchi navbatda real fotoga
  almashtiring. Qolgan xizmat/uskuna rasmlari illyustrativ bo'lgani uchun generatsiya
  qilingani me'yorda.

---

## 8. KOD BO'YICHA BITTA TOZALASH TAVSIYASI

`src/content/images.ts` dagi **`hero` sloti (2400×1600) endi ishlatilmaydi** — hero
video posteriga o'tgan. Uni hech qayerda `IMAGES.hero` deb chaqirilmaydi va `alt` matni
ham yo'q. Chalkashmaslik uchun manifestdan olib tashlansa bo'ladi. `hero.jpg` faylini
**generatsiya qilish shart emas**.

---

## 9. YAKUNIY CHEK-LIST

- [ ] 26 ta fayl `public/images/` da, aynan jadvaldagi nomlar bilan
- [ ] Har bir faylning piksel o'lchami jadvaldagi bilan bir xil
- [ ] Before/After juftliklari — bir xil rakurs, bir xil yorug'lik
- [ ] `service-outsourcing.jpg` — odamlar markaziy **gorizontal** tasmada (21:9 crop)
- [ ] `service-facade.jpg` — tik fayl, lekin syujet markaziy **gorizontal** tasmada (4:3 ga kesiladi)
- [ ] `service-marble.jpg` — gorizontal fayl, lekin syujet markaziy **vertikal** tasmada (3:4 ga kesiladi)
- [ ] `service-general.jpg` — syujet markaziy **vertikal** tasmada (baland panel)
- [ ] `service-floors.jpg` — syujet markazda (kvadrat crop)
- [ ] `project-1.jpg` — 21:9 va 4:5 ikkalasida ham ishlaydi
- [ ] `about-hero.jpg` — 3:4 tik panel va 4:3 gorizontal, ikkalasida ham ishlaydi
- [ ] `about-control.jpg` — tik, o'rta/quyuq tonli (qorong'i bo'limda turadi)
- [ ] Kadrda matn / logotip / suv belgisi yo'q
- [ ] `npm run build` → `[assets] 26/26 image slots resolved`

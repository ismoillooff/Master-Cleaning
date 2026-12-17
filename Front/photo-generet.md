# Clean Master — rasm generatsiya topshirig'i

> Bu fayl **bajariladigan topshiriq**. Ichida 24 ta rasmning aniq nomi, aniq o'lchami,
> to'liq prompti va joylashadigan yo'li bor. Boshqa hujjatga qarash shart emas.

---

## 0. VAZIFA

`c:\Users\User\Desktop\Project\Web Site\Master-Cleaning\Front` loyihasi uchun **24 ta rasm**
generatsiya qilib, `Front/public/images/` papkasiga aniq nomlar bilan joylashtirish.

Tugagach `npm run build` ishga tushirilsa, terminalda quyidagi chiqishi kerak:

```
[assets] 24/24 image slots resolved
```

Agar `missing: ...` ro'yxati chiqsa — o'sha fayllar noto'g'ri nomlangan yoki yo'q.

---

## 1. QAT'IY QOIDALAR

### 1.1 Joylashuv va nom

- Barcha fayllar **`public/images/`** papkasiga tushadi (ichki papka yaratmang)
- Fayl nomi jadvaldagi bilan **aynan** bir xil, kichik harflar, defis bilan
- Format: **`.jpg`**, sifat **85–92**
  (`.webp` / `.avif` / `.png` ham qabul qilinadi, lekin `.jpg` tavsiya etiladi)

### 1.2 O'lcham — majburiy

Jadvaldagi piksel o'lchamlari `src/content/images.ts` da qayd etilgan. Brauzer rasm
yuklanmasdan oldin joyni **shu raqamlar bo'yicha** band qiladi. Boshqa o'lcham bersangiz
sahifa rasm kelganda sakraydi.

Rasm modellari o'z standart o'lchamlarida generatsiya qiladi (1024×1024, 1344×768 va
h.k.). Shuning uchun har bir rasm uchun:

1. Kerakli **nisbatga eng yaqin** qo'llab-quvvatlanadigan o'lchamda generatsiya qiling
2. Keyin **aniq maqsad o'lchamiga** resize/crop qiling (markazdan)
3. Faylni saqlashdan oldin o'lchamni tekshiring

### 1.3 TEGMANG

| Yo'l | Sabab |
|---|---|
| `public/images/hero-poster.jpg` | Hero videosining 0-kadri. Videoga bog'langan — boshqa rasm qo'ysangiz video ishga tushganda sakrash ko'rinadi. **Qayta generatsiya qilmang, o'chirmang.** |
| `public/images/partners/` | Haqiqiy hamkor logotiplari uchun. **Logotip generatsiya qilinmaydi.** |

`hero.jpg` **kerak emas** — u eski slot, hero endi video ishlatadi.

---

## 2. BASE_STYLE — har bir promptga qo'shiladi

Quyidagi matnni **har bir rasm promptining boshiga** qo'ying:

```
BASE_STYLE:
professional documentary photography, real commercial cleaning work in Tashkent
Uzbekistan, natural daylight, neutral white balance, calm restrained colour palette
of cool grey and warm beige, no heavy colour grading, no HDR, sharp architectural
lines, straight verticals, realistic materials, shot on 35mm or 50mm lens,
medium depth of field, photorealistic, high detail, corporate and premium but
understated
```

## 3. NEGATIVE — har bir promptga qo'shiladi

```
NEGATIVE:
text, letters, words, logo, watermark, signage, brand name, close-up portrait,
smiling model looking at camera, thumbs up, stock photo pose, bright yellow rubber
gloves, plastic bucket, mop and household cleaning, neon blue, gradient background,
3d render, illustration, cartoon, fisheye, extreme wide angle, tilted horizon,
lens flare, oversaturated, cluttered, blurry, distorted hands, extra limbs
```

**Kiyim standarti:** barcha xodimlar **to'q ko'k (navy) yoki qora ish kiyimida**.
Yuz asosiy element emas — ish jarayoni ko'rsatiladi, portret emas.

---

## 4. CROP XAVFSIZLIGI — eng ko'p xato shu yerda

Sayt rasmlarni `object-fit: cover` bilan ko'rsatadi, ya'ni **kesadi**. Beshta rasm
o'z formatiga **qarshi** kesiladi. Ularda syujet noto'g'ri joyda bo'lsa — kesilib ketadi.

| Fayl | Fayl formati | Saytda kesiladi | Syujet qayerda bo'lsin |
|---|---|---|---|
| `service-facade` | **tik** 1200×1600 | 4:3 **gorizontal** | markaziy **gorizontal** tasma (o'rta 55% balandlik) |
| `service-marble` | **gorizontal** 1600×1200 | 3:4 **tik** | markaziy **vertikal** tasma (o'rta 55% kenglik) |
| `service-general` | gorizontal 1600×1200 | baland panel ~3:4 | markaziy **vertikal** tasma |
| `service-floors` | gorizontal 1600×1200 | **kvadrat** 1:1 | markazda |
| `service-outsourcing` | gorizontal 1920×1080 | **21:9** | odamlar markaziy **gorizontal** tasmada |
| `project-1` | gorizontal 2400×1350 | **21:9** va **4:5** | markazda, chetlar bo'sh |

**Umumiy qoida:** muhim narsani kadrning chekka choragiga qo'ymang.

---

## 5. BATCH 1 — Bosh sahifa (9 ta, birinchi navbatda)

---

### 1. `service-general.jpg` — **1600×1200**
⚠️ Xizmatlar gridida **baland panelga (~3:4)** kesiladi → syujet markaziy vertikal tasmada

```
BASE_STYLE + Interior of a modern office floor inside a business centre being deep
cleaned. A worker in dark navy uniform operating a professional walk-behind floor
scrubbing machine on large-format porcelain tile. Glass partitions and desks in the
background, softly out of focus. Wide daylight from a full-height window wall. The wet
clean floor reflects the light. The worker and the machine are positioned in the centre
of the frame, with clear space above and below them.
+ NEGATIVE
```

---

### 2. `service-post-construction.jpg` — **1600×1200**
4:3 — xavfsiz

```
BASE_STYLE + A newly finished commercial interior being cleaned after construction
work. Bare concrete and fresh plaster surfaces, protective film partly peeled from a
large window, construction dust visible on one half of the floor and a cleaned section
on the other. A worker in dark navy uniform and a dust mask wiping a window frame. Cool
daylight, unfinished-building atmosphere, ladder and tools nearby.
+ NEGATIVE
```

---

### 3. `service-facade.jpg` — **1200×1600 (tik fayl)**
⚠️ **4:3 gorizontalga kesiladi** — tepa va past qattiq kesiladi

```
BASE_STYLE + A high-rise glass and aluminium composite facade. An industrial rope
access technician suspended on ropes, cleaning the glass with a squeegee, seen from the
side against the building. Sky and clouds reflected in the glass. Strong vertical rhythm
of the window mullions.
COMPOSITION CRITICAL: although the file is portrait, the site crops it to a 4:3
LANDSCAPE box, cutting away the top and bottom. Place the technician and the key facade
detail inside the CENTRAL HORIZONTAL BAND, roughly the middle 55% of the height. Leave
the top quarter and bottom quarter free of anything important.
+ NEGATIVE
```

---

### 4. `service-marble.jpg` — **1600×1200**
⚠️ Xizmatlar gridida **3:4 tikka kesiladi** — chap va o'ng qattiq kesiladi

```
BASE_STYLE + Marble floor restoration in a corporate lobby. A worker in dark navy
uniform operating a heavy rotary polishing machine on light natural marble. Half the
floor is already polished to a mirror reflection, the other half still dull and matte.
Warm indirect lobby lighting, stone columns behind.
COMPOSITION CRITICAL: the file is landscape but the services grid crops it to a 3:4
PORTRAIT panel, cutting away the left and right sides. Place the worker and the machine
inside the CENTRAL VERTICAL BAND, roughly the middle 55% of the width.
+ NEGATIVE
```

---

### 5. `service-floors.jpg` — **1600×1200**
⚠️ Uskunalar bo'limida **kvadratga (1:1)** kesiladi

```
BASE_STYLE + An industrial floor being machine scrubbed inside a large warehouse or
production hall. Polished concrete or epoxy floor, a ride-on or large walk-behind
scrubber driven by a worker in dark navy uniform. Long perspective lines of the hall
receding into the background, racking on both sides, high ceiling with industrial
lighting.
COMPOSITION CRITICAL: also cropped to a SQUARE elsewhere on the site. Keep the machine
and operator CENTRED, and keep the left and right quarters free of important detail.
+ NEGATIVE
```

---

### 6. `service-outsourcing.jpg` — **1920×1080**
⚠️ Desktopda **21:9** ga kesiladi — tepa va past kesiladi

```
BASE_STYLE + A team of six to eight cleaning staff in matching dark navy uniforms at
the start of a shift inside a large commercial building lobby. A supervisor with a
clipboard briefing them. Seen from a respectful middle distance, faces not prominent,
natural unposed stance. Cleaning trolleys and equipment beside them.
COMPOSITION CRITICAL: cropped to an ultra-wide 21:9 band on desktop. EVERY person's
head and torso must sit inside the CENTRAL HORIZONTAL BAND, roughly the middle 55% of
the height. Nothing important in the top or bottom quarter.
+ NEGATIVE
```

---

### 7. `equipment-main.jpg` — **1600×1200**
4:3 — xavfsiz

```
BASE_STYLE + A set of professional cleaning equipment arranged in a clean utility room:
a walk-behind floor scrubbing machine, a high pressure washer, an extraction vacuum, and
labelled chemical canisters on a metal shelf. Orderly, industrial, well maintained.
Neutral grey and dark navy machinery against a plain wall. Documentary
equipment-in-context feel, not a catalogue product shot.
+ NEGATIVE
```

---

### 8. `equipment-detail.jpg` — **1200×1200 (kvadrat)**
1:1 — xavfsiz

```
BASE_STYLE + Close detail of the working head of a professional floor scrubbing
machine: the brush disc, the rubber squeegee blade and the water feed line, resting on
a clean tiled floor. Shallow depth of field, industrial materials, visibly maintained
and in use. Square composition with the subject centred.
+ NEGATIVE
```

---

### 9. `project-1.jpg` — **2400×1350**
⚠️ **Ikki xil kesiladi**: desktop 21:9, mobil 4:5

```
BASE_STYLE + Wide exterior view of a large modern business centre in Tashkent during
the day. Glass and natural stone facade, clean architectural geometry, calm sky. At
ground level a small cleaning team with equipment and a marked vehicle. Architectural
photography with straight verticals.
COMPOSITION CRITICAL: this image is cropped BOTH to an ultra-wide 21:9 on desktop AND
to a tall 4:5 on mobile. The building entrance and the team must sit in the MIDDLE of
the frame both horizontally and vertically. Leave all four outer edges free of critical
detail.
+ NEGATIVE
```

---

## 6. BATCH 2 — Xizmatlar sahifasi (4 ta)

---

### 10. `services-hero.jpg` — **2400×1600**

```
BASE_STYLE + Wide establishing shot of a professional cleaning team working across a
large modern commercial atrium or lobby. Several activities visible at once: a floor
scrubbing machine on the ground level, a worker cleaning a glass balustrade, another
wiping surfaces. Sense of scale and coordination. Daylight falling from a glazed roof.
+ NEGATIVE
```

---

### 11. `service-facade-tall.jpg` — **1200×1800 (tik)**

```
BASE_STYLE + Tall vertical shot of a glass tower facade with two industrial rope access
technicians at different heights, both cleaning the glass. Strong vertical rhythm of the
mullions filling the frame. The building occupies almost the whole image, sky visible
only at the very top.
+ NEGATIVE
```

---

### 12. `service-construction.jpg` — **1600×1200**

```
BASE_STYLE + A large commercial construction site nearing completion being cleaned.
Scaffolding partly removed from the facade, workers in dark navy uniforms and hard hats
clearing construction debris and dust from a finished entrance area. Pallets and
material stacks to one side. Overcast daylight.
+ NEGATIVE
```

---

### 13. `service-outsourcing-team.jpg` — **1920×1080**

```
BASE_STYLE + A large outsourced cleaning crew of ten or more people in matching dark
navy uniforms, gathered at the start of a shift on the floor of a big facility and
beginning to disperse to their zones. Conveys the scale of staffing. Seen from a
distance, faces not prominent, cleaning trolleys and equipment throughout.
+ NEGATIVE
```

---

## 7. BATCH 3 — Before / After (10 ta = 5 juft)

### 7.0 Komponent qanday ishlaydi — kompozitsiya shundan kelib chiqadi

Kod tekshirildi (`src/components/sections/BeforeAfter.tsx`). Slayder:

- `after` — pastki qatlam, butun kadr
- `before` — ustidan, **chapdan** `clip-path` bilan ochiladi
- Foydalanuvchi ajratgichni **0% dan 100% gacha istalgan joyga** suradi
- Render nisbati: **mobil 4:3**, **desktop 16:9** (fayl 1920×1080 = 16:9)
- Yorliqlar: **tepa-chapda "Before"**, **tepa-o'ngda "After"** — ustiga tushadi

Bundan **to'rtta majburiy qoida** kelib chiqadi:

| # | Qoida | Sabab |
|---|---|---|
| 1 | Farq kadrning **butun kengligi** bo'ylab ko'rinsin | Ajratgich istalgan joyda to'xtaydi. Kir faqat chap uchdan birida bo'lsa, 70% ga surganda farq ko'rinmaydi |
| 2 | Sahna — **kenglik bo'ylab davom etadigan sirt** (pol, fasad, devor) | Markazda bitta katta obyekt bo'lsa, vertikal ajratgich uni g'ayritabiiy kesadi |
| 3 | Muhim detal **markaziy 75% kenglikda** | Mobilda 4:3 ga kesiladi — chap va o'ng chetlar yo'qoladi |
| 4 | Tepa-chap va tepa-o'ng burchaklar **bo'sh** | U yerga "Before" / "After" yorliqlari tushadi |

---

### ⚠️ MAJBURIY ISH TARTIBI

Sayt bu ikkita rasmni **ustma-ust qo'yib o'rtasidan kesadi** (slayder). Shuning uchun:

1. **Avval `after` ni generatsiya qiling**
2. **O'sha faylni kirish rasmi sifatida bering** (`image-to-image`)
3. **Denoise / strength past qiymatda** (~0.3–0.45) — faqat iflosllik qo'shilsin
4. Rakurs, kadrlash, yorug'lik **o'zgarmasligi shart**

❌ Ikkita mustaqil rasm generatsiya qilmang. Rakurs bir oz farq qilsa ham slayder
buzilgan ko'rinadi va foydalanuvchi "bu ikki xil joy" deb tushunadi.

✅ Tekshiruv: ikkala faylni ustma-ust qo'ying — devor, deraza, ustun, gorizont chizig'i
**bir xil pikselda** turishi kerak.

---

### 7.1 — REMONT · `ba-post-construction-after.jpg` / `ba-post-construction-before.jpg`
**1920×1080** · Kategoriya: «Remont»

**Sahna:** yangi qurib bitkazilgan tijorat ofisi, hali topshirilmagan. Chapdan o'ngga
uzluksiz davom etadigan katta formatli keramogranit pol; o'ng tomonda to'liq balandlikdagi
oyna devor; chapda va orqada silliq oq gipsli devorlar. Xona bo'sh.

**Kamera:** ko'z balandligi (~1.6 m), pastga ~10° qiya, 35 mm, to'g'ridan-to'g'ri —
pol kadrning pastki uchdan ikki qismini egallaydi va **butun kenglik bo'ylab** davom etadi.

**Yorug'lik:** o'ng tomondagi oyna devordan kunduzgi bulutli yorug'lik, yumshoq, aralash
soya yo'q.

**AFTER — birinchi generatsiya:**
```
BASE_STYLE + A newly completed commercial office interior, fully cleaned and ready to
hand over to the client. A continuous large-format porcelain tile floor running the full
width of the frame, spotless and lightly reflecting the daylight. A full-height glazed
wall on the right with perfectly clear glass and no protective film. Smooth clean white
plastered walls on the left and at the back. The room is completely empty — no furniture,
no tools, no people. Soft overcast daylight from the glazed wall, even and shadow-free.
Camera at eye level about 1.6 metres, tilted down roughly 10 degrees, 35mm lens, straight
on to the back wall.
COMPOSITION: the floor must span the ENTIRE width of the frame and read as one continuous
surface. Keep the top-left and top-right corners visually quiet. Keep all key detail
within the central 75% of the width.
+ NEGATIVE
```

**BEFORE — AFTER dan `image-to-image`, `strength 0.35–0.45`:**
```
Keep the camera position, framing, lens, perspective and lighting EXACTLY the same as the
input image. Do not move the walls, the glazed wall, the floor tile lines or the horizon.
Change ONLY the state of cleanliness, and distribute the change EVENLY ACROSS THE WHOLE
WIDTH of the frame:
- a continuous layer of grey construction dust over the entire floor, left edge to right
  edge, with footprints and drag marks through it
- dried cement and plaster splashes on the tiles, spread across the full width
- white paint spots and drips on the floor and along the skirting
- translucent protective film still taped over the glazed wall, cloudy and creased
- a haze of fine dust on every surface, including the glass
- a few pieces of construction debris: an empty cement bag, offcuts of plasterboard, a
  crumpled sheet of protective film
Still no people and no furniture.
+ NEGATIVE
```

---

### 7.2 — FASAD · `ba-facade-after.jpg` / `ba-facade-before.jpg`
**1920×1080** · Kategoriya: «Fasad»

**Sahna:** biznes markaz fasadining bir qismi — shisha panellar va tabiiy tosh qoplama
navbatlashib, **kadrning butun kengligi bo'ylab** takrorlanadi. Odam yo'q.

**Kamera:** yerdan biroz pastdan yuqoriga ~15°, 50 mm, fasadga to'g'ri — vertikal
chiziqlar tik, gorizont qiyshaymagan.

**Yorug'lik:** yumshoq bulutli kunduz. To'g'ridan-to'g'ri quyosh **yo'q** — aks holda
ikkala kadrda soya boshqacha tushadi va juftlik buziladi.

**AFTER:**
```
BASE_STYLE + A section of a modern business-centre facade, freshly washed. Alternating
bays of large glass panels and light natural stone cladding repeating across the full
width of the frame. The glass is perfectly clear and evenly reflects a calm overcast sky.
The stone is clean and bright with crisp, clean joints. Aluminium mullions are clean and
even in tone. No people, no equipment, no scaffolding. Soft overcast daylight, no direct
sun, no hard shadows. Camera slightly below, looking up about 15 degrees, 50mm lens,
square-on to the facade with perfectly straight verticals.
COMPOSITION: the facade must fill the entire frame edge to edge as a repeating rhythm, so
that any vertical slice of the image shows the same kind of surface. Keep the top-left and
top-right corners visually quiet.
+ NEGATIVE
```

**BEFORE — `image-to-image`, `strength 0.35–0.45`:**
```
Keep the camera position, framing, lens, perspective and lighting EXACTLY the same as the
input image. Do not move the mullions, the stone joints or the panel edges — every
architectural line must stay on exactly the same pixels. Change ONLY the state of
cleanliness, spread EVENLY ACROSS THE WHOLE WIDTH:
- a dull grey film of urban dust and pollution over every glass panel, reducing the
  reflection and making the sky in the glass look milky
- dried rain streaks running vertically down the glass and the stone, on every bay
- grey grime accumulated in the stone joints and in the corners of every frame
- dark staining and water runoff marks beneath each window sill
- a chalky, weathered look on the stone cladding
Keep the sky itself and the overall exposure unchanged. Still no people and no scaffolding.
+ NEGATIVE
```

---

### 7.3 — MARMAR · `ba-marble-after.jpg` / `ba-marble-before.jpg`
**1920×1080** · Kategoriya: «Marmar»

**Sahna:** korporativ lobbi — och rangli tabiiy marmar pol, kadrning butun kengligi
bo'ylab. Orqada ustunlar qatori va shift chiroqlari (ular polda aks etadi — bu aynan
polirovka farqini ko'rsatadigan asosiy detal).

**Kamera:** ~1.4 m balandlik, pastga ~20° — pol kadrning katta qismini egallaydi.
50 mm.

**Yorug'lik:** shiftdagi bir tekis chiroqlar. Aks etish **AFTER** ning asosiy dalili.

**AFTER:**
```
BASE_STYLE + A polished natural marble floor in a corporate lobby, restored to a mirror
finish. The pale marble runs across the entire width of the frame as one continuous
surface with an even, glossy sheen. A row of columns and the ceiling lights are clearly
mirrored in the floor along the whole width. Crisp clean grout lines between the slabs.
No people, no furniture, no equipment. Even indirect ceiling lighting. Camera at about 1.4
metres, tilted down roughly 20 degrees so the floor fills most of the frame, 50mm lens.
COMPOSITION: the reflective floor must span the full width — a vertical slice taken
anywhere across the image should show the same mirror quality. Keep the top-left and
top-right corners visually quiet.
+ NEGATIVE
```

**BEFORE — `image-to-image`, `strength 0.35–0.45`:**
```
Keep the camera position, framing, lens, perspective and lighting EXACTLY the same as the
input image. Do not move the columns, the ceiling lights, the slab joints or the horizon.
Change ONLY the condition of the marble surface, EVENLY ACROSS THE WHOLE WIDTH:
- remove the mirror reflection completely; the columns and ceiling lights are no longer
  visible in the floor anywhere across the frame
- make the marble dull, matte and hazy with a grey bloom over the entire surface
- add worn traffic paths, fine scratch webbing and circular scuff marks across every slab
- darken and dirty the grout lines
- add a few dried liquid stains and dull patches, distributed across the full width
Keep the ceiling, columns and lighting exactly as they are. Still no people.
+ NEGATIVE
```

---

### 7.4 — POL · `ba-floor-after.jpg` / `ba-floor-before.jpg`
**1920×1080** · Kategoriya: «Pol»

**Sahna:** ombor yoki ishlab chiqarish sexi — epoksid yoki silliqlangan beton pol.
Ikki yonda stellajlar, o'rtada keng yo'lak. Pol kadrning butun kengligini egallaydi.

**Kamera:** ~1.5 m, pastga ~25°, 35 mm, yo'lak bo'ylab to'g'riga — perspektiva chiziqlari
markazga yig'iladi.

**Yorug'lik:** yuqoridagi sanoat chiroqlari, bir tekis.

**AFTER:**
```
BASE_STYLE + An industrial epoxy or polished-concrete warehouse floor immediately after
machine deep cleaning. The floor spans the entire width of the frame as one continuous
uniform surface, clean and evenly toned, with a soft even sheen. Steel racking on both
sides, a wide clear aisle down the middle, high ceiling with industrial lighting. Clean
expansion joints. No people, no pallets in the aisle. Camera at about 1.5 metres, tilted
down roughly 25 degrees, 35mm lens, looking straight down the aisle.
COMPOSITION: the floor must read as one clean continuous surface from the left edge to the
right edge. Keep the top-left and top-right corners visually quiet.
+ NEGATIVE
```

**BEFORE — `image-to-image`, `strength 0.35–0.45`:**
```
Keep the camera position, framing, lens, perspective and lighting EXACTLY the same as the
input image. Do not move the racking, the aisle lines, the expansion joints or the
vanishing point. Change ONLY the condition of the floor, EVENLY ACROSS THE WHOLE WIDTH:
- black rubber tyre marks from forklift traffic, curving across the full width of the
  aisle, not just in the centre
- ground-in dark dirt along every expansion joint and at the base of the racking on both
  sides
- dull, worn, greyed patches where the sheen is gone, spread from edge to edge
- dried spill stains and scattered dust and debris across the whole floor
Keep the racking, the ceiling and the lighting exactly as they are. Still no people.
+ NEGATIVE
```

---

### 7.5 — GENERAL · `ba-general-after.jpg` / `ba-general-before.jpg`
**1920×1080** · Kategoriya: «General cleaning»

**Sahna:** ochiq ofis (open-plan). Bir qator stollar kadr bo'ylab chapdan o'ngga davom
etadi, orqada shisha to'siqlar, o'ngda derazalar. Odam yo'q.

**Kamera:** ~1.6 m, deyarli gorizontal (pastga ~5°), 35 mm, stollar qatoriga to'g'ri —
farq ham polda, ham stollarda, ham shishada bir vaqtda ko'rinadi.

**Yorug'lik:** derazadan kunduzgi yorug'lik + shift chiroqlari.

**AFTER:**
```
BASE_STYLE + An open-plan office immediately after a full professional clean. A row of
desks runs from the left edge to the right edge of the frame, all clear and wiped, with
chairs pushed in neatly and evenly. Clean flooring with no marks, spotless glass
partitions behind with no fingerprints, empty waste bins, cables tidy. Windows on the
right letting in soft daylight, plus even ceiling lighting. No people, no clutter, no
paper on the desks.
COMPOSITION: the desk row, the flooring and the glass partitions must all continue across
the FULL width of the frame, so that any vertical slice shows all three surfaces. Keep the
top-left and top-right corners visually quiet.
+ NEGATIVE
```

**BEFORE — `image-to-image`, `strength 0.35–0.45`:**
```
Keep the camera position, framing, lens, perspective and lighting EXACTLY the same as the
input image. Do not move the desks, the chairs, the glass partitions, the windows or the
floor lines. Change ONLY the tidiness and cleanliness, EVENLY ACROSS THE WHOLE WIDTH:
- a visible layer of dust on every desk surface and on the window sills, from the left
  edge to the right edge
- fingerprints, smears and dust on all the glass partitions along the whole row
- overflowing waste bins with litter beside them, more than one, spread along the row
- stains, scuff marks and dulled patches on the flooring across the full width
- scattered paper, used disposable cups and tangled cables on several desks along the row
- chairs left pulled out at irregular angles
Keep the architecture, the furniture positions and the lighting exactly as they are.
Still no people.
+ NEGATIVE
```

---

### 7.6 Har juftdan keyingi majburiy tekshiruv

Juftlik tayyor bo'lgach, saqlashdan **oldin**:

1. **Ustma-ust qo'ying** — `before` ni `after` ustiga 50% shaffoflikda joylashtiring.
   Devor burchagi, ustun, deraza romi, pol choki, gorizont — hammasi **bir xil pikselda**
   turishi kerak. Siljish bo'lsa — `before` ni qayta generatsiya qiling (strength ni
   pasaytiring).

2. **Vertikal ajratgich testi** — kadrni 25%, 50%, 75% da vertikal kesib ko'ring.
   **Uchala nuqtada ham** chap (iflos) va o'ng (toza) o'rtasida aniq farq ko'rinishi kerak.
   Agar 75% da farq yo'qolsa — iflosllik butun kenglikka tarqalmagan, qayta qiling.

3. **Mobil crop testi** — kadrni 4:3 ga markazdan kesing. Asosiy farq hali ham
   ko'rinyaptimi? Yo'q bo'lsa — syujet juda chetda.

4. **Yorliq zonasi** — tepa-chap va tepa-o'ng burchakda (~200×60 px) muhim detal yo'qligini
   tekshiring; u yerga "Before" / "After" yozuvi tushadi.

5. **O'lcham** — ikkala fayl ham aniq **1920×1080**.

---

## 8. IXTIYORIY (1 ta)

### 24. `project-2.jpg` — **2400×1350**

Hozir "Loyihalar" bo'limi real ma'lumot yo'qligi uchun umuman render qilinmaydi.
Faqat kelajakda kerak bo'ladi.

```
BASE_STYLE + Wide exterior view of a large industrial facility or factory complex in
Uzbekistan during the day, with a cleaning team and equipment working at the entrance
area. Architectural photography, straight verticals, calm sky. Keep the key subject
centred and the outer edges free of critical detail.
+ NEGATIVE
```

---

## 9. YAKUNIY TEKSHIRUV

Generatsiya tugagach, ketma-ket bajaring:

```bash
# 1. Fayllar joyidami va nechta?
ls public/images/

# 2. Loyiha ularni ko'ryaptimi?
npm run build
```

Kutilayotgan chiqish:

```
[assets] 24/24 image slots resolved
```

### Chek-list

- [ ] 24 ta fayl `public/images/` da (ichki papkasiz)
- [ ] Nomlar aynan jadvaldagidek — kichik harf, defis, `.jpg`
- [ ] Har bir faylning piksel o'lchami aniq mos
- [ ] `hero-poster.jpg` va `partners/` **tegilmagan**
- [ ] `hero.jpg` generatsiya **qilinmagan** (kerak emas)
- [ ] 5 juft before/after — rakurs va yorug'lik bir xil, ustma-ust qo'yganda mos tushadi
- [ ] Har juft **25% / 50% / 75%** vertikal kesimda farq ko'rsatadi (§7.6 test 2)
- [ ] Har juft 4:3 markaziy cropda ham farqni saqlaydi (mobil)
- [ ] Before/After yorliq burchaklari (tepa-chap, tepa-o'ng) bo'sh
- [ ] `service-facade` — syujet markaziy **gorizontal** tasmada
- [ ] `service-marble` va `service-general` — syujet markaziy **vertikal** tasmada
- [ ] `service-floors` — syujet markazda (kvadrat crop)
- [ ] `service-outsourcing` — odamlar markaziy gorizontal tasmada (21:9)
- [ ] `project-1` — 21:9 va 4:5 ikkalasida ham ishlaydi
- [ ] Hech bir kadrda matn, logotip yoki suv belgisi yo'q
- [ ] Barcha xodimlar to'q ko'k / qora ish kiyimida

---

## 10. HALOL OGOHLANTIRISH

`ba-*` (before/after) va `project-*` rasmlari — bu «biz aynan shu ishni bajardik» degan
**da'vo**. Generatsiya qilingan rasm bilan sayt texnik jihatdan ishlaydi, lekin bu
guruhlar uchun **real obyekt fotosi ancha kuchli** va huquqiy jihatdan xavfsizroq.

Imkoniyat bo'lganda avval shu 12 ta rasmni (10 ta before/after + 2 ta project) real
fotoga almashtiring. Qolgan 12 tasi (xizmat va uskuna rasmlari) illyustrativ bo'lgani
uchun generatsiya qilingani me'yorda.

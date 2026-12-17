<div align="center">

# MASTER CLEANING

### Korporativ sayt · Kontent boshqaruvi · Buyurtma va murojaatlar

**Next.js frontend va Django REST Framework backend**

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Django](https://img.shields.io/badge/Django-6-092E20?logo=django&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

[Domen](https://master-cleaning.uz) · [Dasturchi](https://t.me/ismoillooff)

</div>

---

## 📖 Loyiha haqida

Master Cleaning professional cleaning va outsourcing xizmatlari uchun korporativ sayt va CMS’dan iborat. Frontend xizmatlar va kompaniya kontentini ko‘rsatadi; Django API’da public o‘qish va autentifikatsiyalangan admin o‘zgartirish marshrutlari ajratilgan.

Sayt o‘zbek va rus tillariga mo‘ljallangan. Harakat tizimida GSAP/ScrollTrigger va Lenis ishlatiladi; vizual chuqurlik fotografiya va kompozitsiya orqali yaratilgan.

## 🧭 Mundarija

- [Imkoniyatlar](#-imkoniyatlar)
- [Arxitektura](#-arxitektura)
- [Tuzilma](#-tuzilma)
- [O‘rnatish](#-ornatish)
- [Muhit](#️-muhit)
- [Tekshiruv](#-tekshiruv)
- [Production](#-production-va-malum-holat)
- [Aloqa](#-dasturchi)

## ✨ Imkoniyatlar

| Qism | Vazifa |
|---|---|
| Public sayt | Xizmatlar, loyihalar, FAQ, media va aloqa |
| CMS | Kontent CRUD, chop etish holati va foydalanuvchi rollari |
| Murojaatlar | Lead qabul qilish, takroriy murojaat oynasi va eksport |
| Media | Yuklash limitlari, fayl boshqaruvi va rasm tekshiruvlari |
| Integratsiya | Sozlanganda Telegram va email bildirishnomalari |
| API | `/api/v1/public/…` va `/api/v1/admin/…` |

## 🏗 Arxitektura

```text
Brauzer ──> Next.js App Router
                 └─ Django / DRF
                       ├─ Public o‘qish API
                       ├─ Session + CSRF bilan admin API
                       ├─ PostgreSQL
                       └─ Media / cache / bildirishnomalar
```

## 📁 Tuzilma

```text
Front/
  src/            Next.js sahifalari, admin va komponentlar
  public/         Statik rasmlar va resurslar
  scripts/        Asset, UI va API tekshiruvlari
Backend/
  apps/           Kontent, foydalanuvchi, lead va media modullari
  config/         Settings, URL, WSGI va ASGI
  requirements.txt
deploy/           Server shablonlari
```

## 🚀 O‘rnatish

Node.js 22 va Python 3.14 tavsiya etiladi; amaldagi backend shu Python liniyasida ishlaydi. `Backend/requirements.txt` Django 6.1 liniyasini ko‘rsatadi. PostgreSQL uchun yangi, alohida baza va rol yarating.

```bash
git clone https://github.com/ismoillooff/Master-Cleaning.git
cd Master-Cleaning/Backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
# SECRET_KEY, DB_* va lokal host sozlamalarini kiriting
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py runserver 127.0.0.1:8006
```

```bash
cd Master-Cleaning/Front
npm ci
# .env.local sozlamalarini Front/README.md asosida yarating
npm run dev
```

Backenddagi lokal DB alternativalarini [backend qo‘llanmasi](Backend/README.md) va `config/settings/` orqali tanlang. Production bazaning dumpi, leadlar, admin paroli va media fayllari repoda yo‘q.

## ⚙️ Muhit

| Guruh | Muhim qiymatlar |
|---|---|
| Django | `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` |
| Baza | `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` |
| Origin | `SITE_URL`, `FRONTEND_URL`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS` |
| TLS | `BEHIND_TLS_PROXY`, secure cookie/redirect/HSTS sozlamalari |
| Media | Fayl hajmi, rasm o‘lchami va `MEDIA_ROOT` |
| Bildirishnoma | Telegram va email sozlamalari |
| Cache/revalidate | `REDIS_URL`, `FRONTEND_REVALIDATE_URL`, `FRONTEND_REVALIDATE_SECRET` |

Admin API uchun session cookie va CSRF oqimini saqlang. Frontendga server maxfiy qiymatlarini `NEXT_PUBLIC_*` orqali chiqarmang.

## 🧪 Tekshiruv

```bash
cd Backend
.venv/bin/python manage.py check
.venv/bin/python manage.py test

cd ../Front
npm run assets
npm run typecheck
npm run lint
npm run build
```

`Front/package.json` da API, admin, lead, media va kontent uchun alohida QA skriptlari ham bor. E2E tekshiruvlarni test bazada bajaring; ayrimlari ma’lumot yaratadi yoki o‘zgartiradi. Qo‘llanmalar: [Frontend](Front/README.md), [Backend](Backend/README.md).

## 🌍 Production va ma’lum holat

Production frontend `next build` natijasini `next start` bilan beradi:

```bash
cd Front
npm ci
npm run build
npm run start -- --hostname 127.0.0.1 --port 8007
```

Backend alohida Gunicorn servisi va Nginx reverse proxy bilan ishlatiladi. Amaldagi eski server inventarida backend `8006` da faol, frontend esa `next: not found` sabab ishga tushmayotgan edi. Bu repo kodni saqlash uchun joylandi; ushbu nashr jonli serverdagi frontend muammosini avtomatik tuzatmaydi. Deploymentdan oldin dependency install va production buildni alohida yakunlang.

Next.js’ning ushbu versiyasi uchun kod o‘zgartirishda `Front/AGENTS.md` va o‘rnatilgan Next hujjatlariga amal qiling.

GitHub nashri tayyorlanganda alohida manba nusxasida `npm ci` va `npm run build` muvaffaqiyatli bajarildi. Bu tekshiruv eski serverdagi ishlayotgan fayllar yoki servislarni o‘zgartirmadi.

## 🤝 Dasturchi

**Hayotbek Ismoilov — Ismoillooff** · [Portfolio](https://ismoillooff.uz/uz) · [Telegram](https://t.me/ismoillooff) · [GitHub](https://github.com/ismoillooff) · [Instagram](https://instagram.com/ismoillooff)

Brend, tasvirlar va mijoz materiallari tegishli egalariga tegishli. Koddan foydalanish shartlarini loyiha egasi yoki muallif bilan kelishing.

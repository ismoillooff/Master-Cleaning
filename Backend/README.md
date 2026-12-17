# Clean Master — Backend

Django + Django REST Framework backend for the Clean Master website and its
custom admin panel.

Two APIs, one database:

| | |
|---|---|
| **`/api/v1/public/…`** | Read-only, unauthenticated. Serves the website. Only published content. |
| **`/api/v1/admin/…`** | Session-authenticated. Serves the CMS panel. Full CRUD, role-enforced. |

---

## Contents

1. [Requirements](#requirements)
2. [Quick start](#quick-start)
3. [Configuration](#configuration)
4. [Architecture](#architecture)
5. [Authentication](#authentication)
6. [Permissions](#permissions)
7. [API reference](#api-reference)
8. [Example requests](#example-requests)
9. [Content migration from the frontend](#content-migration-from-the-frontend)
10. [Management commands](#management-commands)
11. [Tests](#tests)
12. [Production](#production)
13. [Frontend integration](#frontend-integration)

---

## Requirements

| | Version | Why |
|---|---|---|
| Python | **3.12 – 3.14** | Django 6.1 supports 3.12+ |
| Django | **6.1** | Current stable. Django 5.2 LTS does not support Python 3.14, so LTS was not an option on this interpreter. |
| PostgreSQL | **14+** | Production database |

SQLite is available for local development only. Production settings ignore the
flag entirely and always use PostgreSQL.

---

## Quick start

```bash
cd Backend

# 1. Virtual environment
python -m venv .venv
source .venv/bin/activate          # macOS / Linux
.venv\Scripts\activate             # Windows PowerShell
# On Windows the Python launcher is usually needed: py -3 -m venv .venv

# 2. Dependencies
pip install -r requirements.txt

# 3. Environment
cp .env.example .env               # Copy-Item .env.example .env  (PowerShell)
#    Generate a key and paste it into SECRET_KEY:
python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"

# 4. Database
python manage.py migrate

# 5. Move the website's current content into the database
python manage.py seed_cleanmaster

# 6. An account to log in with
python manage.py createsuperuser

# 7. Run
python manage.py runserver
```

Then:

* API docs — <http://localhost:8000/api/docs/>
* Health — <http://localhost:8000/health/>
* Emergency Django console — <http://localhost:8000/django-admin/>

---

## Configuration

Every setting is read from the environment. `.env.example` lists all of them
with comments; the ones that matter most:

| Variable | Notes |
|---|---|
| `SECRET_KEY` | Required in production; the process refuses to start without it. |
| `ALLOWED_HOSTS` | Comma-separated. `*` is rejected in production. |
| `CORS_ALLOWED_ORIGINS` | Exact origins for the site and the admin panel. `*` is rejected. |
| `CSRF_TRUSTED_ORIGINS` | Must include the admin panel's origin or cookie auth cannot work. |
| `USE_SQLITE` | Development only. Ignored by production settings. |
| `DB_*` | PostgreSQL connection. Required in production. |
| `BEHIND_TLS_PROXY` | Set `True` **only** when Nginx/Cloudflare terminates TLS *and* strips a client-supplied `X-Forwarded-Proto`. |
| `SECURE_HSTS_SECONDS` | Start at `0`. Raise only after HTTPS is confirmed — it cannot be undone remotely. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional. Leads are saved either way. |
| `FRONTEND_REVALIDATE_URL` / `_SECRET` | Optional. Pings Next.js to rebuild pages after a publish. |

### Settings modules

```
config/settings/base.py          shared; nothing here decides whether the site is live
config/settings/development.py   DEBUG, SQLite, browsable API, localhost CORS
config/settings/production.py    DEBUG=False, PostgreSQL, secure cookies, fail-closed checks
config/settings/test.py          in-memory DB, fast hasher, throttling left ON
```

`production.py` refuses to start on a wildcard host, a wildcard CORS origin, a
missing secret key or missing database credentials. A misconfigured deployment
fails loudly rather than serving with development defaults.

---

## Architecture

```
Backend/
├── manage.py
├── requirements.txt              runtime deps
├── requirements-prod.txt         + gunicorn
├── requirements-dev.txt          + black, ruff
├── .env.example
│
├── config/
│   ├── settings/                 base / development / production / test
│   ├── urls.py                   root: health, docs, django-admin
│   ├── urls_public.py            /api/v1/public/…
│   ├── urls_admin.py             /api/v1/admin/…
│   ├── wsgi.py  asgi.py
│
├── common/                       the layer every app is built on
│   ├── models.py                 UUID / timestamps / attribution / soft delete /
│   │                             publishing / ordering abstract models
│   ├── enums.py                  every choice set, declared once
│   ├── permissions.py            the role matrix
│   ├── serializers.py            LocalizedField, publish guard, reorder payloads
│   ├── views.py                  BaseAdminViewSet, BasePublicViewSet
│   ├── validators.py             phone, URL, slug, upload, SVG, HTML sanitiser
│   ├── pagination.py  cache.py  exceptions.py  utils.py
│
├── apps/
│   ├── core/                     health, dashboard, publishing + revalidation services,
│   │                             management commands
│   ├── accounts/                 custom User, roles, session auth, login/logout/me
│   ├── audit/                     who did what
│   ├── media_library/            MediaAsset, upload pipeline, dependency checks
│   ├── seo/                      SeoFieldsMixin + SeoEntry
│   ├── navigation/               header / footer menus
│   ├── settings_app/             the SiteSettings singleton
│   ├── services/                 Service, inclusions, gallery, blocks, ObjectType
│   ├── partners/                 Partner + marquee controls
│   ├── projects/                 Project + gallery
│   ├── faq/                      Faq
│   ├── videos/                   VideoMedia + the YouTube/Instagram parser
│   ├── before_after/             BeforeAfter pairs
│   ├── pages/                    Page, PageSection, Stat, ProcessStep
│   └── leads/                    Lead, intake service, CSV export
│
└── tests/                        186 tests
```

### Design decisions worth knowing

**UUID primary keys.** Sequential ids leak volume (`/leads/1841/` tells you how
many enquiries the business has had) and make an id guessable, which turns any
missing permission check into a full table read.

**Soft delete is the default manager.** `Model.objects` returns only rows that
are not soft-deleted; `Model.all_objects` sees everything. A deleted service
cannot reappear in a list because someone forgot a filter.

**Localised columns, resolved server-side.** Content carries `title_uz` /
`title_ru`. The public API returns one `title`, in the requested language, with
a fallback to Uzbek — so the frontend never inspects a language suffix and
adding a third language is a data change, not a component change. The admin API
exposes both columns.

**JSON with a schema.** `ServiceBlock.data` and `PageSection.data` are JSON
fields, but every payload is validated against a schema chosen by its type
(`apps/services/blocks.py`, `apps/pages/sections.py`). An unknown key is a 400,
not a section that renders `undefined` in production.

**Media is always a relation.** No model stores an image URL in a text column.
That makes alt text editable in one place, makes "where is this logo used?"
answerable, and makes a move to S3 a storage-backend change.

---

## Authentication

**Session cookies, not JWT.**

The only client is a first-party admin panel talking to a backend the same
organisation runs. In that shape a JWT buys nothing and costs the two hardest
problems in token auth: where to store the token (localStorage is readable by
any XSS) and how to revoke it (a stateless token stays valid until it expires,
so "disable this account now" does not).

A Django session is `HttpOnly`, revocable by deleting one row, rotated on login
against fixation, and needs no refresh dance. CSRF is the tax.

### The flow a frontend must implement

```js
const API = "https://api.cleanmaster.uz/api/v1/admin";

// 1. Get the CSRF cookie before the first unsafe request.
await fetch(`${API}/auth/csrf/`, { credentials: "include" });

const csrf = document.cookie
  .split("; ").find((c) => c.startsWith("cm_csrftoken="))?.split("=")[1];

// 2. Log in. The session cookie is set by the response.
await fetch(`${API}/auth/login/`, {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
  body: JSON.stringify({ email, password }),
});

// 3. Every subsequent unsafe request carries the same header.
await fetch(`${API}/services/`, {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
  body: JSON.stringify({ title_uz: "Yangi xizmat" }),
});
```

`credentials: "include"` is required on **every** call, including GETs.

**Cross-origin note.** `SESSION_COOKIE_SAMESITE = "Lax"` means the admin panel
should be served from the same site as the API — e.g. `cleanmaster.uz` and
`api.cleanmaster.uz`. Two unrelated domains would need `SameSite=None; Secure`,
which widens CSRF exposure; putting the panel on a subdomain is the better fix.

Endpoints: `auth/csrf/`, `auth/login/`, `auth/logout/`, `auth/me/`,
`auth/password/`.

Login is rate-limited (`THROTTLE_LOGIN`, default 10/hour per address) and
returns the same generic message — *"Login yoki parol noto'g'ri."* — for an
unknown email, a wrong password and a disabled account. Distinguishing them
would turn the login form into an account-existence oracle.

---

## Permissions

Enforced server-side on every endpoint. Hiding a button in the panel is a UX
decision; `common/permissions.py` is the control.

| Resource | VIEWER | EDITOR | ADMIN | SUPER_ADMIN |
|---|:---:|:---:|:---:|:---:|
| Content — read | ✅ | ✅ | ✅ | ✅ |
| Content — create / edit drafts | ❌ | ✅ | ✅ | ✅ |
| Content — **publish / unpublish / archive** | ❌ | ❌ | ✅ | ✅ |
| Content — delete / restore | ❌ | ❌ | ✅ | ✅ |
| Media — upload, edit alt text | ❌ | ✅ | ✅ | ✅ |
| Media — delete | ❌ | ❌ | ✅ | ✅ |
| Navigation — edit | ❌ | ❌ | ✅ | ✅ |
| Site settings — read | ✅ | ✅ | ✅ | ✅ |
| Site settings — edit | ❌ | ❌ | ✅ | ✅ |
| Leads — read, update status/notes, export | ❌ | ❌ | ✅ | ✅ |
| Audit log — read | ❌ | ❌ | ✅ | ✅ |
| Audit log — write | ❌ | ❌ | ❌ | ❌ |
| Users & roles | ❌ | ❌ | ❌ | ✅ |
| Dashboard | ✅ | ✅ | ✅ | ✅ |

Notes:

* **An EDITOR cannot publish.** The rule lives on the serializer as well as on
  the publish action, so `PATCH {"status": "published"}` is refused too.
* **An EDITOR cannot see leads at all.** Someone who writes headlines has no
  reason to hold a list of customers' phone numbers.
* **Site settings are ADMIN, not SUPER_ADMIN.** They are the site's *content* —
  a phone number an office manager must be able to correct. System
  configuration lives in environment variables and is not editable through the
  API at all.
* **The audit log is read-only for everyone.** An audit log an administrator can
  edit is not an audit log.
* **Accounts are deactivated, never deleted** — a deleted user would turn every
  audit entry they ever wrote into an anonymous row. A super admin cannot
  deactivate or demote the account they are currently using.

---

## API reference

Full, generated, always current: **`/api/schema/`** and **`/api/docs/`**.
In production both are behind a staff session unless `API_DOCS_PUBLIC=True`.

### Public — `/api/v1/public/`

| Method | Path | Notes |
|---|---|---|
| GET | `services/` · `services/{slug}/` | filters: `featured`, `object_type`, `layout`, `search` |
| GET | `projects/` · `projects/{slug}/` | filters: `featured`, `service`, `object_type` |
| GET | `partners/` | unpaginated; only partners that have a logo |
| GET | `videos/` | filters: `platform`, `featured`, `service` |
| GET | `before-after/` | filters: `category`, `service` |
| GET | `faqs/` | filters: `category`, `service` |
| GET | `object-types/` · `stats/` · `process-steps/` | unpaginated |
| GET | `pages/{slug}/` | page + enabled sections |
| GET | `site-settings/` | safe public fields only |
| GET | `navigation/?area=header\|footer` | tree; omit `area` for both menus |
| GET | `seo/?path=/xizmatlar` | metadata for one route |
| **POST** | **`leads/`** | the only public write |

Every read accepts `?lang=uz|ru` (or `Accept-Language`) and returns
locale-resolved keys.

### Admin — `/api/v1/admin/`

`services`, `service-blocks`, `service-images`, `object-types`, `projects`,
`project-media`, `partners`, `videos`, `before-after`, `faqs`, `pages`,
`page-sections`, `stats`, `process-steps`, `navigation`, `seo`, `media`,
`leads`, `users`, `audit-log`.

Each content collection has, in addition to CRUD:

```
POST   {id}/publish/     {id}/unpublish/    {id}/archive/    {id}/restore/
GET    trash/            POST reorder/      POST bulk-status/
```

Plus:

```
GET/PATCH  site-settings/          the singleton
GET        dashboard/              counts, recent leads, recent activity
GET        roles/                  role picker options
GET        leads/export/           CSV, audited
GET        media/{id}/usages/      where a file is used
POST       videos/detect/          parse a pasted URL without saving
```

### Error format

Every error, from every endpoint:

```json
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "Ma'lumotlar to'g'ri emas.",
    "fields": { "phone": ["Telefon raqami noto'g'ri. Masalan: +998 90 123 45 67"] }
  }
}
```

Codes: `validation_error`, `not_authenticated`, `authentication_failed`,
`permission_denied`, `csrf_failed`, `not_found`, `method_not_allowed`,
`throttled` (with `retry_after`), `media_in_use`, `server_error`.

Python tracebacks never reach a response.

---

## Example requests

### Login

```bash
curl -X POST http://localhost:8000/api/v1/admin/auth/login/ \
  -H 'Content-Type: application/json' -c cookies.txt \
  -d '{"email":"admin@cleanmaster.uz","password":"…"}'
```

```json
{
  "id": "0f1c…", "email": "admin@cleanmaster.uz", "full_name": "Clean Master",
  "role": "super_admin", "role_label": "Super admin",
  "permissions": { "can_publish": true, "can_manage_users": true, "…": true }
}
```

### Public services

```bash
curl 'http://localhost:8000/api/v1/public/services/?lang=ru'
```

```json
{
  "count": 7, "page": 1, "pages": 1, "page_size": 12,
  "next": null, "previous": null,
  "results": [{
    "id": "6d2a…",
    "slug": "general-cleaning",
    "code_key": "general",
    "number": "01",
    "layout": "editorial",
    "title": "Генеральная уборка",
    "short_title": "Генеральная",
    "summary": "…",
    "image": {
      "id": "9b7e…",
      "url": "http://localhost:8000/media/uploads/ab/abcd….jpg",
      "thumbnail": "http://localhost:8000/media/thumbs/ab/abcd….webp",
      "width": 1600, "height": 1067,
      "alt": "…", "focal_x": 0.5, "focal_y": 0.5
    },
    "featured": false, "order": 0
  }]
}
```

### Submit a lead

```bash
curl -X POST http://localhost:8000/api/v1/public/leads/ \
  -H 'Content-Type: application/json' \
  -d '{
        "name": "Anvar Karimov",
        "phone": "+998 90 123 45 67",
        "service": "fasad",
        "area": "2000 m²",
        "source_page": "/uz/xizmatlar",
        "source_section": "hero",
        "utm_source": "instagram"
      }'
```

```json
{ "success": true, "id": "1f4c…", "message": "So'rovingiz qabul qilindi. Tez orada bog'lanamiz." }
```

### Create a service (admin)

```bash
curl -X POST http://localhost:8000/api/v1/admin/services/ \
  -b cookies.txt -H "X-CSRFToken: $CSRF" -H 'Content-Type: application/json' \
  -d '{
        "title_uz": "Fasad tozalash",
        "title_ru": "Мойка фасадов",
        "number": "03",
        "layout": "sticky",
        "summary_uz": "Balandlikdagi ishlar",
        "inclusions": [
          {"title_uz": "Oynalarni yuvish", "title_ru": "Мойка окон", "order": 0}
        ]
      }'
```

The slug is derived from `title_uz` when omitted. An EDITOR gets a draft; only
an ADMIN may set `status: "published"`.

### Create a partner

```bash
curl -X POST http://localhost:8000/api/v1/admin/partners/ \
  -b cookies.txt -H "X-CSRFToken: $CSRF" -H 'Content-Type: application/json' \
  -d '{"name":"Hilton Tashkent","logo":"9b7e…","row":"row_1","logo_scale":1.1,
       "status":"published"}'
```

Publishing without a logo is refused — an empty tile in a logo strip is worse
than one fewer logo.

### Add a video

```bash
curl -X POST http://localhost:8000/api/v1/admin/videos/ \
  -b cookies.txt -H "X-CSRFToken: $CSRF" -H 'Content-Type: application/json' \
  -d '{"url":"https://youtu.be/dQw4w9WgXcQ","title_uz":"Fasad tozalash jarayoni"}'
```

`platform`, `external_id` and `canonical_url` are derived and read-only. The
same video pasted as `watch?v=`, `youtu.be/` or `/shorts/` is recognised as one
record. Any host that is not YouTube or Instagram is rejected.

### Upload media

```bash
curl -X POST http://localhost:8000/api/v1/admin/media/ \
  -b cookies.txt -H "X-CSRFToken: $CSRF" \
  -F 'file=@fasad.jpg' -F 'alt_uz=Fasad tozalash' -F 'alt_ru=Мойка фасада'
```

Returns `201` for a new file, `200` with the existing record if the same bytes
are already in the library.

---

## Content migration from the frontend

The website's copy lives in `src/content/{uz,ru,company,services,partners}.ts`.
Retyping ~700 lines of bilingual text into a Python fixture would guarantee it
drifts, so it is exported instead:

```bash
# from the repository root, only when the frontend copy changes
npx tsx scripts/export-seed-content.mjs
```

That writes `Backend/apps/core/management/commands/data/cleanmaster_seed.json`
(committed). Then:

```bash
python manage.py seed_cleanmaster
```

Current payload: **7 services** (with inclusions and object types),
**12 object types**, **4 stats**, **5 process steps**, **7 FAQs**,
**4 navigation links**, **2 SEO records**, **10 partners with their logos
imported into the media library**, and the full site settings row.

The command is:

* **idempotent** — every row is matched on a stable natural key;
* **non-destructive** — an existing row is left alone unless `--force`, so
  re-running it after launch never overwrites an edit the client made.

Nothing is invented. Projects, videos and before/after pairs are **not** seeded,
because there is no real data for them.

```bash
python manage.py seed_cleanmaster --force        # refresh existing rows
python manage.py seed_cleanmaster --skip-logos   # skip the media import
```

---

## Management commands

| Command | Purpose |
|---|---|
| `seed_cleanmaster` | Content migration (above) |
| `create_initial_admin` | First super admin from `CM_ADMIN_EMAIL` / `CM_ADMIN_PASSWORD`. Refuses to invent a default. |
| `check_media_usage` | Lists unused uploads and any live reference to a deleted file |
| `createsuperuser` | Django's own, interactive |

---

## Tests

```bash
python manage.py test --settings=config.settings.test
```

**186 tests.** In-memory SQLite, a fast password hasher, throttling left
switched on because several tests exist to prove the throttles work.

| Module | Covers |
|---|---|
| `test_auth` | login, generic errors, HttpOnly cookie, throttling, CSRF enforced *and* satisfied, password change |
| `test_permissions` | the full role matrix, anonymous access, audit-log immutability, lock-out protection |
| `test_publication` | draft → published → archived for every content type, soft delete, trash/restore, cache invalidation, reorder atomicity |
| `test_video_parser` | four YouTube URL shapes, Instagram reel/post, rejected hosts, `javascript:`/`data:`/`file:` schemes, duplicates, Instagram poster requirement |
| `test_leads` | validation, phone normalisation, honeypot, throttle, duplicate window, PII never exposed, notes kept out of the audit log, notification failure does not lose the lead |
| `test_media` | executable renamed `.png`, PHP payload, lying `Content-Type`, oversized file/dimensions, SVG with `<script>`/`onload`/`javascript:` href, deduplication, dependency-protected delete |
| `test_public_api` | locale resolution and fallback, absolute media URLs, admin-only fields absent, filtering, write protection |
| `test_content_crud` | full service CRUD, slug rules, HTML sanitisation, block schemas, partner limits, navigation URL safety, site settings, dashboard, health |

---

## Production

### Checks

```bash
DJANGO_SETTINGS_MODULE=config.settings.production python manage.py check --deploy
```

Currently reports **no issues** with the documented environment.

### Gunicorn

```bash
pip install -r requirements-prod.txt
python manage.py migrate --noinput
python manage.py collectstatic --noinput

gunicorn config.wsgi:application \
  --bind 127.0.0.1:8000 \
  --workers 3 \
  --timeout 60 \
  --access-logfile - --error-logfile -
```

Worker count depends on the server. A common starting point is
`(2 × CPU cores) + 1`, then measure — more workers on a small VPS costs memory
without adding throughput.

### Nginx

Static files are handled by WhiteNoise, so Nginx only needs to proxy and to
serve user-uploaded media directly — streaming uploads through Django puts the
application in the path of every image request.

```nginx
server {
    server_name api.cleanmaster.uz;

    client_max_body_size 12M;          # matches MEDIA_MAX_UPLOAD_BYTES + headroom

    location /media/ {
        alias /srv/cleanmaster/Backend/media/;
        expires 30d;
        add_header Cache-Control "public, immutable";
        add_header X-Content-Type-Options nosniff;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;   # requires BEHIND_TLS_PROXY=True
    }
}
```

`add_header X-Content-Type-Options nosniff` on `/media/` matters: it is what
stops a browser from re-interpreting an uploaded file as HTML.

### Deployment checklist

- [ ] `DJANGO_SETTINGS_MODULE=config.settings.production`
- [ ] `SECRET_KEY` set, unique, never committed
- [ ] `ALLOWED_HOSTS` — real domains, no `*`
- [ ] `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` — exact origins
- [ ] PostgreSQL reachable; `DB_SSLMODE=require` if it is not on localhost
- [ ] `BEHIND_TLS_PROXY=True` **only** if the proxy strips client `X-Forwarded-Proto`
- [ ] HTTPS confirmed working, **then** raise `SECURE_HSTS_SECONDS`
- [ ] `python manage.py migrate && collectstatic`
- [ ] `check --deploy` clean
- [ ] `media/` on persistent storage and in the backup schedule
- [ ] `REDIS_URL` set if running more than one worker (otherwise the public
      cache is per-process)
- [ ] `API_DOCS_PUBLIC=False`

---

## Frontend integration

### Lead submission

Every "Ariza qoldirish" button posts to `POST /api/v1/public/leads/` with
`service` (slug), `source_page` and `source_section`. Phone-call buttons stay
`tel:` links — they are not enquiries.

Include the hidden `company` field in the form and leave it empty; it is the
honeypot.

### The Hero is frontend territory

The backend stores **what** the hero shows — video URL, poster, title,
subtitle, CTA label — on the site settings row. It stores nothing about **how**:
no animation timings, no device rules, no GSAP configuration. "Video on desktop,
none on mobile" stays a frontend decision, because the backend cannot see the
viewport.

### Cache revalidation

Set `FRONTEND_REVALIDATE_URL` and `FRONTEND_REVALIDATE_SECRET`, and the backend
POSTs `{"entity": "...", "paths": [...]}` with an `X-Revalidate-Secret` header
after every publish. The Next.js route should compare the header against the
same secret and call `revalidateTag`/`revalidatePath`.

There is no admin-editable webhook target on purpose — "let the admin POST to
any URL" is a server-side request forgery primitive, not a feature.

### Locale

Send `?lang=uz` or `?lang=ru`. Responses come back with plain keys (`title`,
`summary`, `alt`), already resolved, falling back to Uzbek when a Russian
string is missing.

---

## Code style

```bash
pip install -r requirements-dev.txt
black .          # line length 100
ruff check .
```

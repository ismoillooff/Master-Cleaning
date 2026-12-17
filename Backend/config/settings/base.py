"""
Settings shared by every environment.

Nothing here decides whether the site is live. `development.py` and
`production.py` do, and they are the only files allowed to relax or tighten a
security setting. Anything that must differ between the two — DEBUG, cookie
flags, allowed hosts, database engine — is deliberately *absent* or set to the
safe value here, so a forgotten override fails closed rather than open.
"""

from __future__ import annotations

from pathlib import Path

import environ

# Backend/config/settings/base.py -> Backend/
BASE_DIR = Path(__file__).resolve().parents[2]

env = environ.Env()

# A .env file is optional: on a server the values usually arrive as real
# environment variables (systemd, Docker, the platform's secret store), and
# reading a file that is not there must not be an error.
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    environ.Env.read_env(str(_env_file))


# ─────────────────────────────────────────────────────────────────────────────
# CORE
# ─────────────────────────────────────────────────────────────────────────────

# No default. development.py supplies a throwaway key for local work;
# production.py refuses to boot without a real one. A shared "insecure-..."
# default is how a development key ends up signing production sessions.
SECRET_KEY = env("SECRET_KEY", default=None)

DEBUG = False

ALLOWED_HOSTS: list[str] = []

SITE_URL = env("SITE_URL", default="http://localhost:8000")
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:3000")

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"


# ─────────────────────────────────────────────────────────────────────────────
# APPLICATIONS
# ─────────────────────────────────────────────────────────────────────────────

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "django_filters",
    "corsheaders",
    "drf_spectacular",
]

LOCAL_APPS = [
    "apps.core",
    "apps.accounts",
    "apps.audit",
    "apps.media_library",
    "apps.seo",
    "apps.navigation",
    "apps.settings_app",
    "apps.services",
    "apps.partners",
    "apps.projects",
    "apps.faq",
    "apps.videos",
    "apps.before_after",
    "apps.pages",
    "apps.leads",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS


MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    # CORS must precede CommonMiddleware so that a redirect issued by
    # APPEND_SLASH still carries the CORS headers a browser needs to read it.
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


# ─────────────────────────────────────────────────────────────────────────────
# DATABASE
# ─────────────────────────────────────────────────────────────────────────────
#
# PostgreSQL is the production database. The engine is read from the
# environment rather than hardcoded so a test runner or a local machine can
# swap it — but production.py asserts it really is PostgreSQL, so "it worked on
# my SQLite" can never reach a server (§3).

DATABASES = {
    "default": {
        "ENGINE": env("DB_ENGINE", default="django.db.backends.postgresql"),
        "NAME": env("DB_NAME", default="cleanmaster"),
        "USER": env("DB_USER", default="cleanmaster"),
        "PASSWORD": env("DB_PASSWORD", default=""),
        "HOST": env("DB_HOST", default="127.0.0.1"),
        "PORT": env("DB_PORT", default="5432"),
        "CONN_MAX_AGE": env.int("DB_CONN_MAX_AGE", default=60),
        "ATOMIC_REQUESTS": False,
        "OPTIONS": {},
    }
}


# ─────────────────────────────────────────────────────────────────────────────
# AUTHENTICATION
# ─────────────────────────────────────────────────────────────────────────────

AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.ModelBackend"]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 10},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Argon2 would be better still, but it needs a compiled dependency that this
# project does not otherwise require. PBKDF2 with Django's default iteration
# count is the strongest option available with zero extra packages, and the
# hasher list is ordered so switching later re-hashes on next login for free.
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
    "django.contrib.auth.hashers.ScryptPasswordHasher",
]


# ─────────────────────────────────────────────────────────────────────────────
# SESSIONS / CSRF  (see §10, §67 — the admin authenticates with a cookie)
# ─────────────────────────────────────────────────────────────────────────────

SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_NAME = "cm_session"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = env.int("SESSION_COOKIE_AGE", default=60 * 60 * 12)  # 12h
SESSION_EXPIRE_AT_BROWSER_CLOSE = False
SESSION_SAVE_EVERY_REQUEST = True  # sliding expiry for a working admin session

CSRF_COOKIE_NAME = "cm_csrftoken"
# Readable by JavaScript on purpose: the admin panel is a fetch client and has
# to copy this value into the X-CSRFToken header. The token is not a
# credential — the session cookie is, and that one stays HttpOnly.
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
# Cookies cross-origin require this plus an explicit origin allowlist; the
# combination of credentials and a wildcard is rejected by every browser, which
# is a useful guarantee that no wildcard can creep in here.
CORS_ALLOW_CREDENTIALS = True


# ─────────────────────────────────────────────────────────────────────────────
# INTERNATIONALISATION
# ─────────────────────────────────────────────────────────────────────────────

LANGUAGE_CODE = "uz"
TIME_ZONE = "Asia/Tashkent"
USE_I18N = True
USE_TZ = True

# The two content languages. `uz` is the source language: a missing Russian
# string falls back to Uzbek rather than rendering an empty section (§17).
CONTENT_LANGUAGES = ["uz", "ru"]
DEFAULT_CONTENT_LANGUAGE = "uz"


# ─────────────────────────────────────────────────────────────────────────────
# STATIC & MEDIA
# ─────────────────────────────────────────────────────────────────────────────

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [d for d in [BASE_DIR / "static"] if d.exists()]

MEDIA_URL = env("MEDIA_URL", default="/media/")
MEDIA_ROOT = Path(env("MEDIA_ROOT", default=str(BASE_DIR / "media")))

# Django's storage registry. Swapping the default backend for S3/R2 is a change
# to this dict and nothing else — no model or serializer names a filesystem
# path, they all go through the storage API (§28).
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# Anything larger is streamed to a temp file instead of being held in memory.
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 12 * 1024 * 1024
DATA_UPLOAD_MAX_NUMBER_FIELDS = 2000


# ─────────────────────────────────────────────────────────────────────────────
# UPLOAD POLICY (§29, §30)
# ─────────────────────────────────────────────────────────────────────────────

MEDIA_MAX_UPLOAD_BYTES = env.int("MEDIA_MAX_UPLOAD_BYTES", default=10 * 1024 * 1024)
MEDIA_ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
    "image/svg+xml",
]
MEDIA_ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".avif", ".svg"]
MEDIA_MAX_IMAGE_DIMENSION = env.int("MEDIA_MAX_IMAGE_DIMENSION", default=8000)


# ─────────────────────────────────────────────────────────────────────────────
# DJANGO REST FRAMEWORK
# ─────────────────────────────────────────────────────────────────────────────

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "apps.accounts.authentication.CsrfSessionAuthentication",
    ],
    # Deny by default. Every public endpoint opts out explicitly with
    # AllowAny, which makes "did I forget to protect this?" a grep rather than
    # a guess (§13).
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_PAGINATION_CLASS": "common.pagination.AdminPagination",
    "PAGE_SIZE": 25,
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "EXCEPTION_HANDLER": "common.exceptions.api_exception_handler",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        # Scopes are attached per view; a single global rate would either
        # throttle a working admin or fail to protect the login form (§65).
        "login": env("THROTTLE_LOGIN", default="10/hour"),
        "lead": env("THROTTLE_LEAD", default="12/hour"),
        "public": env("THROTTLE_PUBLIC", default="600/hour"),
        "admin": env("THROTTLE_ADMIN", default="2000/hour"),
        "export": env("THROTTLE_EXPORT", default="30/hour"),
    },
    "DEFAULT_VERSIONING_CLASS": None,
    "UNAUTHENTICATED_USER": "django.contrib.auth.models.AnonymousUser",
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Clean Master API",
    "DESCRIPTION": (
        "Clean Master backend — public read API for the website and "
        "authenticated admin API for the CMS panel."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SCHEMA_PATH_PREFIX": "/api/v1",
    "SORT_OPERATIONS": False,
    # Several models have a `status` or a `category` column with different
    # value sets. Without these the generator invents names like
    # `Category80eEnum`, which are stable but unreadable in a client SDK.
    "ENUM_NAME_OVERRIDES": {
        "ContentStatusEnum": "common.enums.ContentStatus.choices",
        "UserRoleEnum": "apps.accounts.models.UserRole.choices",
        "LeadStatusEnum": "common.enums.LeadStatus.choices",
        "FaqCategoryEnum": "common.enums.FaqCategory.choices",
        "BeforeAfterCategoryEnum": "common.enums.BeforeAfterCategory.choices",
        "VideoPlatformEnum": "common.enums.VideoPlatform.choices",
        "MediaTypeEnum": "common.enums.MediaType.choices",
        "MarqueeRowEnum": "common.enums.MarqueeRow.choices",
        "NavigationAreaEnum": "common.enums.NavigationArea.choices",
        "ServiceLayoutEnum": "common.enums.ServiceLayout.choices",
        "ServiceBlockTypeEnum": "common.enums.ServiceBlockType.choices",
        "PageSectionTypeEnum": "common.enums.PageSectionType.choices",
        "AuditActionEnum": "common.enums.AuditAction.choices",
        "LocaleEnum": "common.enums.Locale.choices",
    },
}


# ─────────────────────────────────────────────────────────────────────────────
# CACHE (§84)
# ─────────────────────────────────────────────────────────────────────────────
#
# Locmem in development, Redis in production when REDIS_URL is set. Public
# reads go through `common.cache`, which is the only place that knows which one
# is in use — so introducing Redis later changes this dict and nothing else.

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "cleanmaster-default",
    }
}

PUBLIC_CACHE_SECONDS = env.int("PUBLIC_CACHE_SECONDS", default=120)


# ─────────────────────────────────────────────────────────────────────────────
# INTEGRATIONS (§86, §87)
# ─────────────────────────────────────────────────────────────────────────────
#
# Both are optional and both are read at call time, not import time, so an
# unconfigured deployment simply does not notify anyone — it never fails a
# visitor's enquiry.

FRONTEND_REVALIDATE_URL = env("FRONTEND_REVALIDATE_URL", default="")
FRONTEND_REVALIDATE_SECRET = env("FRONTEND_REVALIDATE_SECRET", default="")

TELEGRAM_BOT_TOKEN = env("TELEGRAM_BOT_TOKEN", default="")
TELEGRAM_CHAT_ID = env("TELEGRAM_CHAT_ID", default="")

LEAD_DUPLICATE_WINDOW_SECONDS = env.int("LEAD_DUPLICATE_WINDOW_SECONDS", default=60)


# ─────────────────────────────────────────────────────────────────────────────
# EMAIL
# ─────────────────────────────────────────────────────────────────────────────

EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", default="")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="Clean Master <noreply@cleanmaster.uz>")


# ─────────────────────────────────────────────────────────────────────────────
# LOGGING (§98)
# ─────────────────────────────────────────────────────────────────────────────
#
# Lead payloads and credentials are never logged. The security logger is kept
# separate so a host can route failed logins and rejected uploads somewhere a
# human actually reads.

LOG_LEVEL = env("LOG_LEVEL", default="INFO")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{asctime} {levelname} {name} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
    },
    "root": {"handlers": ["console"], "level": LOG_LEVEL},
    "loggers": {
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "django.request": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "cleanmaster.security": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "cleanmaster": {"handlers": ["console"], "level": LOG_LEVEL, "propagate": False},
    },
}


# ─────────────────────────────────────────────────────────────────────────────
# SECURITY DEFAULTS
# ─────────────────────────────────────────────────────────────────────────────
#
# Safe in every environment; production.py adds the ones that only make sense
# behind HTTPS.

SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"

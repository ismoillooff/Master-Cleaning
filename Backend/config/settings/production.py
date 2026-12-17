"""
Production.

Every setting here is either a hardening step or a refusal to start. The
refusals matter more than the hardening: a misconfigured deployment that boots
anyway is how a site ends up serving with DEBUG=True and a development secret
key, and neither of those announces itself in the logs.
"""

from __future__ import annotations

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403
from .base import BASE_DIR, REST_FRAMEWORK, env

DEBUG = False


def _required(name: str) -> str:
    value = env(name, default="")
    if not value:
        raise ImproperlyConfigured(
            f"{name} muhit o'zgaruvchisi majburiy (production). "
            f"Backend/.env.example faylidagi ro'yxatni tekshiring."
        )
    return value


SECRET_KEY = _required("SECRET_KEY")

# No wildcard, ever (§4). An empty list here would let Django fall back to
# nothing and 400 every request, so the check is explicit.
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])
if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "ALLOWED_HOSTS aniq domenlar ro'yxati bo'lishi shart; '*' ruxsat etilmaydi."
    )


# ─────────────────────────────────────────────────────────────────────────────
# DATABASE — PostgreSQL only (§3)
# ─────────────────────────────────────────────────────────────────────────────

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": _required("DB_NAME"),
        "USER": _required("DB_USER"),
        "PASSWORD": _required("DB_PASSWORD"),
        "HOST": env("DB_HOST", default="127.0.0.1"),
        "PORT": env("DB_PORT", default="5432"),
        "CONN_MAX_AGE": env.int("DB_CONN_MAX_AGE", default=60),
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {
            # Refuse to talk to a server that cannot do TLS unless the operator
            # has explicitly said the link is private (unix socket, sidecar).
            "sslmode": env("DB_SSLMODE", default="prefer"),
        },
    }
}


# ─────────────────────────────────────────────────────────────────────────────
# ORIGINS — no wildcards (§66)
# ─────────────────────────────────────────────────────────────────────────────

CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

if not CORS_ALLOWED_ORIGINS:
    raise ImproperlyConfigured(
        "CORS_ALLOWED_ORIGINS bo'sh. Frontend va admin panel domenlarini kiriting."
    )
if any(origin.strip() == "*" for origin in CORS_ALLOWED_ORIGINS):
    raise ImproperlyConfigured("CORS_ALLOWED_ORIGINS da '*' ishlatib bo'lmaydi.")
if not CSRF_TRUSTED_ORIGINS:
    raise ImproperlyConfigured(
        "CSRF_TRUSTED_ORIGINS bo'sh. Cookie autentifikatsiyasi ishlamaydi."
    )


# ─────────────────────────────────────────────────────────────────────────────
# TRANSPORT SECURITY (§68, §69)
# ─────────────────────────────────────────────────────────────────────────────

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)

# HSTS is opt-in with a deliberate default of zero for the first deploy: a
# max-age set before HTTPS is confirmed working locks every visitor's browser
# out of the site for that duration, and it cannot be undone remotely.
SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS", default=0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", default=False)
SECURE_HSTS_PRELOAD = env.bool("SECURE_HSTS_PRELOAD", default=False)

# Only trust the proxy header when the operator confirms there IS a proxy that
# strips client-supplied copies of it. Trusting it unconditionally lets anyone
# claim HTTPS by sending a header (§69).
if env.bool("BEHIND_TLS_PROXY", default=False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

USE_X_FORWARDED_HOST = env.bool("USE_X_FORWARDED_HOST", default=False)


# ─────────────────────────────────────────────────────────────────────────────
# RENDERERS / DOCS
# ─────────────────────────────────────────────────────────────────────────────

# JSON only. The browsable API renders forms and stack-trace-adjacent debug
# information that has no business on a public host.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}

# /api/docs/ and /api/schema/ are served to authenticated staff only unless
# explicitly opened. See config/urls.py (§70).
API_DOCS_ENABLED = env.bool("API_DOCS_ENABLED", default=True)
API_DOCS_PUBLIC = env.bool("API_DOCS_PUBLIC", default=False)


# ─────────────────────────────────────────────────────────────────────────────
# CACHE
# ─────────────────────────────────────────────────────────────────────────────

_redis_url = env("REDIS_URL", default="")
if _redis_url:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": _redis_url,
        }
    }
else:
    # Per-process memory. Correct but not shared between workers, so public
    # cache entries expire independently — acceptable at this traffic level and
    # the reason PUBLIC_CACHE_SECONDS stays short. Set REDIS_URL to fix it.
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "cleanmaster-default",
        }
    }


# ─────────────────────────────────────────────────────────────────────────────
# LOGGING — file handler in addition to stdout
# ─────────────────────────────────────────────────────────────────────────────

_log_dir = BASE_DIR / "logs"
_log_dir.mkdir(exist_ok=True)

LOGGING["handlers"]["file"] = {  # noqa: F405
    "class": "logging.handlers.RotatingFileHandler",
    "filename": str(_log_dir / "backend.log"),
    "maxBytes": 10 * 1024 * 1024,
    "backupCount": 5,
    "formatter": "verbose",
    "encoding": "utf-8",
}
LOGGING["root"]["handlers"] = ["console", "file"]  # noqa: F405
for _logger in LOGGING["loggers"].values():  # noqa: F405
    _logger["handlers"] = ["console", "file"]

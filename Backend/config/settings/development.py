"""
Local development.

The relaxations here are the ones that cannot reach a server: this module is
never imported by production.py, and production.py refuses to boot if DEBUG is
somehow true.
"""

from .base import *  # noqa: F401,F403
from .base import BASE_DIR, env

DEBUG = env.bool("DEBUG", default=True)

# Only ever used when the environment does not supply one. Rotating it costs
# nothing locally, and production.py has no such fallback.
SECRET_KEY = env(
    "SECRET_KEY",
    default="dev-only-key-not-for-production-0000000000000000000000000000",
)

ALLOWED_HOSTS = env.list(
    "ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "testserver"],
)

# SQLite by default so `migrate && runserver` works on a fresh clone with no
# database server. Set USE_SQLITE=False to develop against the real PostgreSQL
# — which is worth doing at least once before deploying.
if env.bool("USE_SQLITE", default=True):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
            "OPTIONS": {"init_command": "PRAGMA foreign_keys=ON;"},
        }
    }

CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS",
    default=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ],
)

CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS",
    default=["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:8000"],
)

SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

# Browsable API is a genuine productivity win locally and an information leak
# in production, so it is added here rather than in base.py.
REST_FRAMEWORK = {  # noqa: F405
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",
    ],
}

EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

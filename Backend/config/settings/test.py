"""
Test settings.

Kept separate so the suite is fast and deterministic: an in-memory database, a
cheap password hasher, a cache that is cleared between tests, and throttling
left ON — because several tests exist specifically to prove the throttles work
(§78).
"""

from .base import *  # noqa: F401,F403
from .base import REST_FRAMEWORK

DEBUG = False

SECRET_KEY = "test-only-secret-key-0000000000000000000000000000000000"

ALLOWED_HOSTS = ["testserver", "localhost", "127.0.0.1"]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

# PBKDF2 at production iteration counts makes a suite that creates users in
# almost every test several times slower for no extra coverage.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "cleanmaster-test",
    }
}

PUBLIC_CACHE_SECONDS = 0

CORS_ALLOWED_ORIGINS = ["http://localhost:3000"]
CSRF_TRUSTED_ORIGINS = ["http://localhost:3000"]

SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}

# Uploaded files go to a temporary directory the suite owns, so a test run
# never writes into the real media root.
import tempfile  # noqa: E402
from pathlib import Path  # noqa: E402

MEDIA_ROOT = Path(tempfile.mkdtemp(prefix="cleanmaster-test-media-"))

LOGGING["root"]["level"] = "ERROR"  # noqa: F405
for _logger in LOGGING["loggers"].values():  # noqa: F405
    _logger["level"] = "ERROR"

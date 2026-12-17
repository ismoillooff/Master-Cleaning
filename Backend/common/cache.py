"""
Public read cache and its invalidation (§84, §85).

Rather than tracking which keys a piece of content appears in — which is a bug
factory, because a service shows up in the services list, the home page payload
and two filtered variants — every public cache key carries a version number.
Publishing anything increments it, and the whole previous generation becomes
unreachable in one operation.

Admin responses are never cached: an editor who saves and then sees the old
value would reasonably conclude the save failed.

── THE GENERATION LIVES IN THE DATABASE ─────────────────────────────────────
It used to live in the cache itself, which is per-process memory by default.
That made invalidation local to whichever worker handled the publish while
every other worker kept serving its own stale generation. See
`apps.core.models.CacheGeneration` for the full account.
"""

from __future__ import annotations

import hashlib

from django.conf import settings


def public_version() -> int:
    from apps.core.models import CacheGeneration

    return CacheGeneration.current()


def invalidate_public_cache() -> int:
    """Called by the publishing service after any change to public content."""
    from apps.core.models import CacheGeneration

    return CacheGeneration.bump()


def public_key(*parts: object) -> str:
    raw = "|".join(str(part) for part in parts)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]
    return f"cm:public:{public_version()}:{digest}"


def cached_public(key: str, producer, *, timeout: int | None = None):
    """Read-through cache. `timeout=0` disables caching (used by the tests)."""
    from django.core.cache import cache

    ttl = settings.PUBLIC_CACHE_SECONDS if timeout is None else timeout
    if not ttl:
        return producer()
    hit = cache.get(key)
    if hit is not None:
        return hit
    value = producer()
    cache.set(key, value, ttl)
    return value

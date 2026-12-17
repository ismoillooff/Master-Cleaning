"""
The public cache generation, stored where every process can see it.

── WHY THIS IS A DATABASE ROW AND NOT A CACHE KEY ───────────────────────────
It was a cache key, and that was wrong in a way that only shows up in
production. The default cache backend is per-process memory, so
`invalidate_public_cache()` bumped the counter belonging to whichever worker
handled the publish. Every OTHER worker went on serving its own cached
responses under its own unchanged counter — for up to `PUBLIC_CACHE_SECONDS`.

The visible symptom is the worst kind: an editor publishes, refreshes the site,
and sees the change or not depending on which worker answered. Refreshing again
"fixes" it. Nothing is logged, and the panel is blamed.

A single-row table shared by every worker removes the failure by construction,
whatever cache backend is configured. It costs one indexed primary-key read per
public request — measured in tens of microseconds, against a cached response
whose alternative is serialising a whole service list.

Redis would also solve it, and `production.py` still prefers Redis for the
RESPONSES. This makes the correctness of invalidation independent of that
choice, so a deployment that has not set `REDIS_URL` is slow rather than wrong.
"""

from __future__ import annotations

from django.db import models


class CacheGeneration(models.Model):
    """One row, always pk=1. Bumped whenever public content changes."""

    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    version = models.PositiveBigIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Kesh avlodi"
        verbose_name_plural = "Kesh avlodi"

    def __str__(self) -> str:
        return f"v{self.version}"

    @classmethod
    def current(cls) -> int:
        row, _ = cls.objects.get_or_create(pk=1)
        return int(row.version)

    @classmethod
    def bump(cls) -> int:
        """
        Increment atomically, in the database.

        `F()` rather than read-modify-write: two publishes landing together
        must produce two increments, not one — a lost increment means one of
        the two publishes never invalidated anything.
        """
        cls.objects.get_or_create(pk=1)
        cls.objects.filter(pk=1).update(version=models.F("version") + 1)
        return cls.current()

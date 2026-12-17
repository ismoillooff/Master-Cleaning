"""
SEO, as a mixin and as a standalone record (§39).

Two shapes because there are two cases. A service has a page of its own, so
its SEO belongs on the service row — one thing to edit, no orphan records.
The home page and the contact page are not entities in this database at all,
so their SEO lives in `SeoEntry`, keyed by route path.

`robots_index` is a boolean rather than a free-text robots directive. An
editor cannot type `noarchive, nosnippet, max-image-preview:none` and quietly
delist the site (§39).
"""

from __future__ import annotations

from django.db import models

from common.models import BaseModel

SEO_TITLE_MAX = 70          # what Google renders before truncating
META_DESCRIPTION_MAX = 320  # generous; the useful part is the first ~155


class SeoFieldsMixin(models.Model):
    """Inherited by every entity that owns a public URL."""

    seo_title_uz = models.CharField(max_length=SEO_TITLE_MAX, blank=True)
    seo_title_ru = models.CharField(max_length=SEO_TITLE_MAX, blank=True)

    meta_description_uz = models.CharField(max_length=META_DESCRIPTION_MAX, blank=True)
    meta_description_ru = models.CharField(max_length=META_DESCRIPTION_MAX, blank=True)

    og_title_uz = models.CharField(max_length=SEO_TITLE_MAX, blank=True)
    og_title_ru = models.CharField(max_length=SEO_TITLE_MAX, blank=True)

    og_description_uz = models.CharField(max_length=META_DESCRIPTION_MAX, blank=True)
    og_description_ru = models.CharField(max_length=META_DESCRIPTION_MAX, blank=True)

    og_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="%(app_label)s_%(class)s_og_images",
    )

    canonical_url = models.URLField(max_length=500, blank=True)
    robots_index = models.BooleanField(default=True)

    class Meta:
        abstract = True


class SeoEntry(BaseModel, SeoFieldsMixin):
    """
    SEO for a route that has no row of its own — "/", "/aloqa".

    The path is stored without the locale prefix, because `/uz/aloqa` and
    `/ru/aloqa` are the same page in two languages and their metadata differs
    only by which of the _uz / _ru columns is read.
    """

    path = models.CharField(max_length=200, unique=True, db_index=True)
    note = models.CharField(max_length=160, blank=True, help_text="Ichki eslatma — public API'da chiqmaydi.")

    class Meta:
        verbose_name = "SEO yozuvi"
        verbose_name_plural = "SEO yozuvlari"
        ordering = ["path"]

    def __str__(self) -> str:
        return self.path

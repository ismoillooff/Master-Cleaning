"""
Site-wide settings, as one row (§38, §101).

── WHY A SINGLETON ROW AND NOT A KEY/VALUE TABLE ────────────────────────────
A key/value table needs no migration to add a setting, which sounds like an
advantage until you need `phone_primary` to be validated as a phone number,
`logo` to be a foreign key into the media library, and the admin panel to know
that `working_hours_ru` is a translation of `working_hours_uz`. Typed columns
give all three; a `value TEXT` column gives none.

Uniqueness is enforced by the database (`singleton` is unique and always 1),
not by a convention someone can forget.
"""

from __future__ import annotations

from django.db import models

from common.models import BaseModel
from common.validators import validate_external_url


class SiteSettings(BaseModel):
    singleton = models.PositiveSmallIntegerField(default=1, unique=True, editable=False)

    # ── identity ─────────────────────────────────────────────────────────────
    company_name = models.CharField(max_length=120, default="Clean Master")

    # ── contact (§38) ────────────────────────────────────────────────────────
    phone_primary = models.CharField(max_length=32, blank=True)
    phone_secondary = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)

    address_uz = models.CharField(max_length=255, blank=True)
    address_ru = models.CharField(max_length=255, blank=True)

    working_hours_uz = models.CharField(max_length=120, blank=True)
    working_hours_ru = models.CharField(max_length=120, blank=True)

    # ── social ───────────────────────────────────────────────────────────────
    telegram_url = models.URLField(max_length=300, blank=True, validators=[validate_external_url])
    instagram_url = models.URLField(max_length=300, blank=True, validators=[validate_external_url])
    youtube_url = models.URLField(max_length=300, blank=True, validators=[validate_external_url])
    facebook_url = models.URLField(max_length=300, blank=True, validators=[validate_external_url])

    # ── default SEO (§39) ────────────────────────────────────────────────────
    default_seo_title_uz = models.CharField(max_length=70, blank=True)
    default_seo_title_ru = models.CharField(max_length=70, blank=True)
    default_seo_description_uz = models.CharField(max_length=320, blank=True)
    default_seo_description_ru = models.CharField(max_length=320, blank=True)

    # ── brand assets ─────────────────────────────────────────────────────────
    logo = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="site_logo_of",
    )
    favicon = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="site_favicon_of",
    )
    default_og_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="site_og_of",
    )

    # ── hero (§124, §125) ────────────────────────────────────────────────────
    #
    # The backend stores WHAT the hero shows. It stores nothing about HOW —
    # no animation timings, no device rules. "Video on desktop, none on
    # mobile" stays a frontend decision, because the backend cannot see the
    # viewport and must never pretend to.
    hero_enabled = models.BooleanField(default=True)
    hero_video_url = models.URLField(max_length=500, blank=True, validators=[validate_external_url])
    hero_poster = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="hero_poster_of",
    )
    hero_title_uz = models.CharField(max_length=200, blank=True)
    hero_title_ru = models.CharField(max_length=200, blank=True)
    hero_subtitle_uz = models.CharField(max_length=300, blank=True)
    hero_subtitle_ru = models.CharField(max_length=300, blank=True)
    hero_cta_label_uz = models.CharField(max_length=60, blank=True)
    hero_cta_label_ru = models.CharField(max_length=60, blank=True)

    # ── footer ───────────────────────────────────────────────────────────────
    footer_tagline_uz = models.CharField(max_length=200, blank=True)
    footer_tagline_ru = models.CharField(max_length=200, blank=True)
    copyright_uz = models.CharField(max_length=200, blank=True)
    copyright_ru = models.CharField(max_length=200, blank=True)

    # ── partner marquee (§26) ────────────────────────────────────────────────
    marquee_enabled = models.BooleanField(default=True)
    marquee_speed = models.CharField(
        max_length=10,
        choices=[("slow", "Sekin"), ("normal", "Odatiy"), ("fast", "Tez")],
        default="normal",
    )

    updated_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        editable=False,
    )

    class Meta:
        verbose_name = "Sayt sozlamalari"
        verbose_name_plural = "Sayt sozlamalari"

    def __str__(self) -> str:
        return self.company_name

    def save(self, *args, **kwargs):
        self.singleton = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls) -> SiteSettings:
        """
        The safe accessor (§101).

        Every caller uses this, so there is never a code path that assumes the
        row exists and crashes on a fresh database.
        """
        obj, _ = cls.objects.get_or_create(singleton=1)
        return obj

"""
Partners and the logo marquee (§26, §103).

── WHY THE LOGO CONTROLS EXIST ──────────────────────────────────────────────
Client logos arrive as whatever file the client has: one is a wordmark three
times wider than the next, another has half a centimetre of built-in padding.
A strip of them looks broken unless each can be nudged. `logo_scale` and the
max-width/height pair are that nudge — bounded to a sane range, so an editor
experimenting cannot produce a logo forty times the size of the row (§103).

The company name is NOT translated. "Clean Master" is "Clean Master" in both
languages; the description around it is what changes.
"""

from __future__ import annotations

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from common.enums import MarqueeRow
from common.models import ContentModel
from common.validators import (
    LOGO_SCALE_MAX,
    LOGO_SCALE_MIN,
    validate_css_length,
    validate_external_url,
)


class Partner(ContentModel):
    name = models.CharField(max_length=120)

    logo = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="partner_logos",
    )

    website = models.URLField(max_length=300, blank=True, validators=[validate_external_url])

    description_uz = models.CharField(max_length=300, blank=True)
    description_ru = models.CharField(max_length=300, blank=True)

    category_uz = models.CharField(max_length=80, blank=True)
    category_ru = models.CharField(max_length=80, blank=True)

    # ── marquee placement (§26) ──────────────────────────────────────────────
    row = models.CharField(max_length=8, choices=MarqueeRow.choices, default=MarqueeRow.AUTO)
    featured = models.BooleanField(default=False, db_index=True)

    # ── optical correction (§103) ────────────────────────────────────────────
    logo_scale = models.FloatField(
        null=True,
        blank=True,
        validators=[MinValueValidator(LOGO_SCALE_MIN), MaxValueValidator(LOGO_SCALE_MAX)],
        help_text=f"{LOGO_SCALE_MIN}–{LOGO_SCALE_MAX}. Bo'sh qoldirilsa 1.0.",
    )
    logo_max_width = models.CharField(max_length=12, blank=True, validators=[validate_css_length])
    logo_max_height = models.CharField(max_length=12, blank=True, validators=[validate_css_length])
    monochrome = models.BooleanField(
        default=False, help_text="Logotipni bir rangda ko'rsatish (strip bir xil ko'rinishi uchun)."
    )

    class Meta:
        verbose_name = "Hamkor"
        verbose_name_plural = "Hamkorlar"
        ordering = ["order", "-created_at"]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["row", "order"]),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_public_ready(self) -> bool:
        """
        A logo strip entry without a logo is an empty gap.

        The public API filters on this rather than on status alone, so an
        unfinished partner is visible in the admin (where it can be finished)
        and invisible on the site (where it would just be a hole).
        """
        return self.is_live and self.logo_id is not None

"""Before / after pairs (§35)."""

from __future__ import annotations

from django.db import models

from common.enums import BeforeAfterCategory
from common.models import ContentModel


class BeforeAfter(ContentModel):
    title_uz = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200, blank=True)

    description_uz = models.CharField(max_length=400, blank=True)
    description_ru = models.CharField(max_length=400, blank=True)

    category = models.CharField(
        max_length=24, choices=BeforeAfterCategory.choices, default=BeforeAfterCategory.GENERAL,
        db_index=True,
    )

    # SET_NULL rather than PROTECT: an editor who deletes an image should get a
    # dependency warning from the media endpoint (§102), not an unfixable
    # integrity error. The publish guard below is what keeps a half-empty pair
    # off the site.
    before_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="before_shots",
    )
    after_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="after_shots",
    )

    service = models.ForeignKey(
        "services.Service", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="before_afters",
    )
    project = models.ForeignKey(
        "projects.Project", null=True, blank=True, on_delete=models.SET_NULL,
        related_name="before_afters",
    )

    class Meta:
        verbose_name = "Oldin / keyin"
        verbose_name_plural = "Oldin / keyin"
        ordering = ["order", "-created_at"]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["category", "order"]),
        ]

    def __str__(self) -> str:
        return self.title_uz

    @property
    def is_complete(self) -> bool:
        """A pair with one photograph is not a before/after, it is a photograph."""
        return self.before_image_id is not None and self.after_image_id is not None

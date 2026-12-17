"""
Video library — links only (§31).

Nothing is ever downloaded from YouTube or Instagram. The row stores which
platform, which id, and the canonical URL rebuilt from that id; the frontend
renders an embed built the same way. That keeps the company clear of hosting
someone else's content and keeps a broken paste from becoming a broken page.
"""

from __future__ import annotations

from django.db import models

from common.enums import VideoPlatform
from common.models import ContentModel

from .parsers import embed_url_for, thumbnail_for


class VideoMedia(ContentModel):
    platform = models.CharField(max_length=16, choices=VideoPlatform.choices, db_index=True)
    external_id = models.CharField(max_length=40, db_index=True)

    # What the editor pasted, kept for reference; `canonical_url` is what is
    # rendered, and it is rebuilt from the id rather than trusted.
    url = models.URLField(max_length=500)
    canonical_url = models.URLField(max_length=500)

    title_uz = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200, blank=True)

    description_uz = models.TextField(max_length=2000, blank=True)
    description_ru = models.TextField(max_length=2000, blank=True)

    poster = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="video_posters",
        help_text="Instagram uchun majburiy — platformada ochiq thumbnail yo'q.",
    )

    service = models.ForeignKey(
        "services.Service",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="videos",
    )
    project = models.ForeignKey(
        "projects.Project",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="videos",
    )

    featured = models.BooleanField(default=False, db_index=True)

    class Meta:
        verbose_name = "Video"
        verbose_name_plural = "Videolar"
        ordering = ["order", "-created_at"]
        constraints = [
            # The same video pasted in three URL shapes is one row.
            models.UniqueConstraint(
                fields=["platform", "external_id"], name="uniq_video_platform_external_id"
            )
        ]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["platform", "external_id"]),
            models.Index(fields=["featured", "order"]),
        ]

    def __str__(self) -> str:
        return self.title_uz

    @property
    def embed_url(self) -> str | None:
        return embed_url_for(self.platform, self.external_id)

    @property
    def derived_thumbnail(self) -> str | None:
        """
        YouTube's thumbnail, constructed from the id. Never scraped, and never
        invented for Instagram — that one returns None and the poster is used.
        """
        return thumbnail_for(self.platform, self.external_id)

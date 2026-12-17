"""
The media library (§27).

── ONE ROW PER FILE, REFERENCED EVERYWHERE ──────────────────────────────────
No model anywhere in this project stores an image URL in a text column. They
all point at a MediaAsset. That is what makes alt text editable in one place,
makes "where is this logo used?" answerable (§102), and makes a move to S3 a
storage-backend change rather than a data migration (§25, §28).

── PATHS ARE DERIVED, NEVER TYPED ───────────────────────────────────────────
The upload path is content-addressed: the same file uploaded twice lands on
the same key and is deduplicated by checksum instead of filling the library
with copies. Nothing outside `upload_path` knows the layout.
"""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from django.db import models

from common.enums import MediaType
from common.models import SoftDeleteModel, TimeStampedModel, UUIDModel


def upload_path(instance: MediaAsset, filename: str) -> str:
    extension = Path(filename).suffix.lower()[:10]
    digest = instance.checksum or str(instance.pk).replace("-", "")
    return f"uploads/{digest[:2]}/{digest[:24]}{extension}"


def thumbnail_path(instance: MediaAsset, filename: str) -> str:
    digest = instance.checksum or str(instance.pk).replace("-", "")
    return f"thumbs/{digest[:2]}/{digest[:24]}.webp"


class MediaAsset(UUIDModel, TimeStampedModel, SoftDeleteModel):
    file = models.FileField(upload_to=upload_path, max_length=255)

    # A cheap derivative for admin grids and lazy-loading placeholders. The
    # original is never touched (§30).
    thumbnail = models.ImageField(upload_to=thumbnail_path, max_length=255, blank=True, null=True)

    media_type = models.CharField(
        max_length=16, choices=MediaType.choices, default=MediaType.IMAGE, db_index=True
    )

    original_filename = models.CharField(max_length=255, blank=True)
    mime_type = models.CharField(max_length=100, blank=True)
    file_size = models.PositiveIntegerField(default=0)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)

    # SHA-256 of the bytes. Indexed, not unique: a soft-deleted row keeps its
    # checksum, and a re-upload after a delete must be allowed to succeed.
    checksum = models.CharField(max_length=64, blank=True, db_index=True)

    title = models.CharField(max_length=160, blank=True)
    alt_uz = models.CharField(max_length=255, blank=True)
    alt_ru = models.CharField(max_length=255, blank=True)
    caption_uz = models.CharField(max_length=255, blank=True)
    caption_ru = models.CharField(max_length=255, blank=True)

    # Focal point, 0–1. Lets the frontend crop to any aspect ratio without
    # re-encoding the file and without cutting off the subject (§27).
    focal_x = models.FloatField(default=0.5)
    focal_y = models.FloatField(default=0.5)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="uploads",
        editable=False,
    )

    class Meta:
        verbose_name = "Media fayl"
        verbose_name_plural = "Media kutubxona"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["media_type", "-created_at"]),
            models.Index(fields=["checksum"]),
        ]

    def __str__(self) -> str:
        return self.title or self.original_filename or str(self.pk)

    @property
    def url(self) -> str:
        return self.file.url if self.file else ""

    @property
    def thumbnail_url(self) -> str:
        return self.thumbnail.url if self.thumbnail else self.url

    @property
    def is_vector(self) -> bool:
        return self.mime_type == "image/svg+xml"

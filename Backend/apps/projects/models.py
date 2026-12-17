"""
Completed projects — the portfolio (§24, §25).

── EVERY FIGURE IS NULLABLE, ON PURPOSE ─────────────────────────────────────
Area, team size, duration and completion date are optional. A project whose
square metreage nobody wrote down is published without it; it is never given a
plausible-looking number to fill the layout. The frontend hides the row when
the value is null, which is the honest version of the same design (§24).
"""

from __future__ import annotations

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.seo.models import SeoFieldsMixin
from common.models import ContentModel, UUIDModel
from common.validators import validate_slug_value


class Project(ContentModel, SeoFieldsMixin):
    slug = models.SlugField(max_length=140, unique=True, validators=[validate_slug_value])

    title_uz = models.CharField(max_length=180)
    title_ru = models.CharField(max_length=180, blank=True)

    summary_uz = models.CharField(max_length=400, blank=True)
    summary_ru = models.CharField(max_length=400, blank=True)

    description_uz = models.TextField(blank=True, max_length=20000)
    description_ru = models.TextField(blank=True, max_length=20000)

    main_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="project_main_images",
    )

    # SET_NULL both times: archiving a service must not delete the proof that
    # the company performed it (§139).
    service = models.ForeignKey(
        "services.Service",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="projects",
    )
    object_type = models.ForeignKey(
        "services.ObjectType",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="projects",
    )

    location_uz = models.CharField(max_length=160, blank=True)
    location_ru = models.CharField(max_length=160, blank=True)

    area_sqm = models.PositiveIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(10_000_000)]
    )
    team_size = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(1000)]
    )
    duration_uz = models.CharField(max_length=80, blank=True)
    duration_ru = models.CharField(max_length=80, blank=True)
    project_date = models.DateField(null=True, blank=True)

    featured = models.BooleanField(default=False, db_index=True)

    class Meta:
        verbose_name = "Loyiha"
        verbose_name_plural = "Loyihalar"
        ordering = ["order", "-created_at"]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["featured", "order"]),
            models.Index(fields=["service", "status"]),
        ]

    def __str__(self) -> str:
        return self.title_uz

    @property
    def cover(self):
        """
        The image that represents this project.

        `main_image` if one is set, otherwise the gallery item flagged as
        cover. Resolving it here means no template ever writes that fallback
        again — and the API never returns a project card with no picture when
        the gallery clearly has one.
        """
        if self.main_image_id:
            return self.main_image
        item = next((row for row in self.media.all() if row.is_cover), None)
        return item.media if item else None


class ProjectMedia(UUIDModel):
    """
    Gallery membership (§25).

    A join row pointing at MediaAsset — never a duplicated file URL, so
    replacing a photograph updates every place it appears.
    """

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="media")
    media = models.ForeignKey(
        "media_library.MediaAsset", on_delete=models.CASCADE, related_name="project_gallery_items"
    )
    order = models.PositiveIntegerField(default=0)
    is_cover = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Loyiha rasmi"
        verbose_name_plural = "Loyiha rasmlari"
        ordering = ["order", "id"]
        constraints = [
            models.UniqueConstraint(fields=["project", "media"], name="uniq_project_media"),
            # At most one cover per project, enforced by the database rather
            # than by whichever code path happened to set the flag last.
            models.UniqueConstraint(
                fields=["project"],
                condition=models.Q(is_cover=True),
                name="uniq_project_cover",
            ),
        ]
        indexes = [models.Index(fields=["project", "order"])]

    def __str__(self) -> str:
        return f"{self.project_id} — {self.media_id}"

"""
Services — the catalogue the whole site is built around (§20–§23).

── WHY `code_key` EXISTS ALONGSIDE `slug` ───────────────────────────────────
`slug` is the URL and belongs to marketing. `code_key` is a stable identifier
the frontend may reference when a service has bespoke components. It is
optional, because a service an editor adds has no code counterpart and must not
need one — the layout falls back to a default. Keeping them separate is what
lets a URL be renamed without breaking a component, and vice versa.

── WHY INCLUSIONS ARE ROWS ──────────────────────────────────────────────────
"Nimalar kiradi" is a list an editor reorders, translates and toggles. As a
comma-separated text column none of those are possible, so it is a table (§22).
"""

from __future__ import annotations

from django.db import models

from apps.seo.models import SeoFieldsMixin
from common.enums import ContentStatus, ServiceBlockType, ServiceLayout
from common.models import ContentModel, UUIDModel
from common.validators import validate_slug_value


class ObjectType(ContentModel):
    """
    The kinds of building a service is performed on — business centre,
    factory, clinic (§23). A shared vocabulary, so the same term is not typed
    three different ways across services and projects.
    """

    title_uz = models.CharField(max_length=120)
    title_ru = models.CharField(max_length=120, blank=True)

    image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="object_type_images",
    )

    status = models.CharField(
        max_length=16, choices=ContentStatus.choices, default=ContentStatus.PUBLISHED, db_index=True
    )

    class Meta:
        verbose_name = "Obyekt turi"
        verbose_name_plural = "Obyekt turlari"
        ordering = ["order", "title_uz"]

    def __str__(self) -> str:
        return self.title_uz


class Service(ContentModel, SeoFieldsMixin):
    number = models.CharField(max_length=8, blank=True, help_text="Sahifadagi tartib raqami, masalan `01`.")
    slug = models.SlugField(max_length=120, unique=True, validators=[validate_slug_value])
    code_key = models.SlugField(
        max_length=60,
        blank=True,
        null=True,
        unique=True,
        help_text="Frontend komponentiga bog'lanish uchun barqaror kalit. Ixtiyoriy.",
    )
    layout = models.CharField(
        max_length=20, choices=ServiceLayout.choices, default=ServiceLayout.EDITORIAL
    )

    title_uz = models.CharField(max_length=160)
    title_ru = models.CharField(max_length=160, blank=True)

    short_title_uz = models.CharField(max_length=80, blank=True)
    short_title_ru = models.CharField(max_length=80, blank=True)

    summary_uz = models.CharField(max_length=400, blank=True)
    summary_ru = models.CharField(max_length=400, blank=True)

    description_uz = models.TextField(blank=True, max_length=20000)
    description_ru = models.TextField(blank=True, max_length=20000)

    main_image = models.ForeignKey(
        "media_library.MediaAsset",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="service_main_images",
    )

    object_types = models.ManyToManyField(
        ObjectType, blank=True, related_name="services"
    )

    featured = models.BooleanField(default=False, db_index=True)

    class Meta:
        verbose_name = "Xizmat"
        verbose_name_plural = "Xizmatlar"
        ordering = ["order", "-created_at"]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["featured", "order"]),
            models.Index(fields=["slug"]),
        ]

    def __str__(self) -> str:
        return self.title_uz


class ServiceInclusion(UUIDModel):
    """One line of "what this service includes" (§22)."""

    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="inclusions")
    title_uz = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200, blank=True)
    order = models.PositiveIntegerField(default=0)
    is_enabled = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Xizmat tarkibi"
        verbose_name_plural = "Xizmat tarkibi"
        ordering = ["order", "id"]
        indexes = [models.Index(fields=["service", "order"])]

    def __str__(self) -> str:
        return self.title_uz


class ServiceImage(UUIDModel):
    """Gallery membership. A join row, so one photo can serve two services."""

    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="gallery")
    media = models.ForeignKey(
        "media_library.MediaAsset", on_delete=models.CASCADE, related_name="service_gallery_items"
    )
    order = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "Xizmat galereyasi"
        verbose_name_plural = "Xizmat galereyasi"
        ordering = ["order", "id"]
        constraints = [
            models.UniqueConstraint(fields=["service", "media"], name="uniq_service_media")
        ]

    def __str__(self) -> str:
        return f"{self.service.title_uz} — {self.media_id}"


class ServiceBlock(UUIDModel):
    """
    A structured content block on a service page (§21).

    `data` is JSON, but it is not a free-for-all: `blocks.validate_block_data`
    checks it against a schema chosen by `block_type`, so an unknown key or a
    missing required one is a 400 rather than a component that renders
    `undefined` in production (§19).
    """

    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="blocks")
    block_type = models.CharField(max_length=20, choices=ServiceBlockType.choices)
    order = models.PositiveIntegerField(default=0)
    is_enabled = models.BooleanField(default=True)
    data = models.JSONField(default=dict, blank=True)

    class Meta:
        verbose_name = "Xizmat bloki"
        verbose_name_plural = "Xizmat bloklari"
        ordering = ["order", "id"]
        indexes = [models.Index(fields=["service", "order"])]

    def __str__(self) -> str:
        return f"{self.get_block_type_display()} ({self.service_id})"

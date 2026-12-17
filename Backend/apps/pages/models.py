"""
Pages, their sections, and the two small collections the home page renders
(§18, §19).

`Stat` and `ProcessStep` are their own tables rather than JSON inside a
section, because they are ordered, translated, individually toggled lists —
everything JSON is bad at and a table is good at.
"""

from __future__ import annotations

from django.db import models

from apps.seo.models import SeoFieldsMixin
from common.enums import ContentStatus, PageSectionType
from common.models import ContentModel, UUIDModel
from common.validators import validate_slug_value


class Page(ContentModel, SeoFieldsMixin):
    slug = models.SlugField(max_length=120, unique=True, validators=[validate_slug_value])
    title_uz = models.CharField(max_length=160)
    title_ru = models.CharField(max_length=160, blank=True)

    # `home`, `services`, `about` … a stable key the frontend route can look
    # up, independent of the slug marketing may rename.
    code_key = models.SlugField(max_length=60, blank=True, null=True, unique=True)

    class Meta:
        verbose_name = "Sahifa"
        verbose_name_plural = "Sahifalar"
        ordering = ["order", "slug"]
        indexes = [models.Index(fields=["status", "is_enabled"])]

    def __str__(self) -> str:
        return self.title_uz


class PageSection(UUIDModel):
    page = models.ForeignKey(Page, on_delete=models.CASCADE, related_name="sections")
    section_type = models.CharField(max_length=24, choices=PageSectionType.choices)
    order = models.PositiveIntegerField(default=0)
    is_enabled = models.BooleanField(default=True)
    data = models.JSONField(default=dict, blank=True)

    class Meta:
        verbose_name = "Sahifa bo'limi"
        verbose_name_plural = "Sahifa bo'limlari"
        ordering = ["order", "id"]
        indexes = [models.Index(fields=["page", "order"])]

    def __str__(self) -> str:
        return f"{self.get_section_type_display()} ({self.page_id})"


class Stat(ContentModel):
    """
    A number on the trust strip — "7+ yil tajriba".

    `value_uz` is shown as authored, because "24/7" is not a number. `count_to`
    drives the count-up animation and is null when the value is not genuinely
    numeric, which is how the frontend knows not to animate it.
    """

    value_uz = models.CharField(max_length=20)
    value_ru = models.CharField(max_length=20, blank=True)
    label_uz = models.CharField(max_length=120)
    label_ru = models.CharField(max_length=120, blank=True)
    count_to = models.PositiveIntegerField(null=True, blank=True)
    suffix = models.CharField(max_length=10, blank=True)

    status = models.CharField(
        max_length=16, choices=ContentStatus.choices, default=ContentStatus.PUBLISHED, db_index=True
    )

    class Meta:
        verbose_name = "Raqam"
        verbose_name_plural = "Raqamlar"
        ordering = ["order", "-created_at"]

    def __str__(self) -> str:
        return f"{self.value_uz} — {self.label_uz}"


class ProcessStep(ContentModel):
    number = models.CharField(max_length=8, blank=True)
    title_uz = models.CharField(max_length=160)
    title_ru = models.CharField(max_length=160, blank=True)
    description_uz = models.CharField(max_length=500, blank=True)
    description_ru = models.CharField(max_length=500, blank=True)

    status = models.CharField(
        max_length=16, choices=ContentStatus.choices, default=ContentStatus.PUBLISHED, db_index=True
    )

    class Meta:
        verbose_name = "Jarayon bosqichi"
        verbose_name_plural = "Jarayon bosqichlari"
        ordering = ["order", "-created_at"]

    def __str__(self) -> str:
        return f"{self.number} {self.title_uz}".strip()

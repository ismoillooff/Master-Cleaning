"""Header and footer menus (§37)."""

from __future__ import annotations

from django.db import models

from common.enums import ContentStatus, NavigationArea
from common.models import ContentModel
from common.validators import validate_link_href


class NavigationItem(ContentModel):
    area = models.CharField(
        max_length=16, choices=NavigationArea.choices, default=NavigationArea.HEADER, db_index=True
    )

    label_uz = models.CharField(max_length=80)
    label_ru = models.CharField(max_length=80, blank=True)

    # Validated on the way in: `javascript:` and protocol-relative `//host`
    # never reach this column (§37).
    url = models.CharField(max_length=500, validators=[validate_link_href])
    open_new_tab = models.BooleanField(default=False)

    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="children"
    )

    # Navigation is not editorial content — a new menu item is meant to appear,
    # not to sit in a drafts queue.
    status = models.CharField(
        max_length=16,
        choices=ContentStatus.choices,
        default=ContentStatus.PUBLISHED,
        db_index=True,
    )

    class Meta:
        verbose_name = "Menyu elementi"
        verbose_name_plural = "Navigatsiya"
        ordering = ["area", "order", "id"]
        indexes = [models.Index(fields=["area", "status", "order"])]

    def __str__(self) -> str:
        return f"{self.get_area_display()}: {self.label_uz}"

    def clean(self):
        from django.core.exceptions import ValidationError

        # One level of nesting is all the design supports, and a cycle would
        # make the public tree builder recurse forever.
        if self.parent_id:
            if self.parent_id == self.pk:
                raise ValidationError({"parent": "Element o'zining ota elementi bo'la olmaydi."})
            if self.parent and self.parent.parent_id:
                raise ValidationError({"parent": "Faqat bitta daraja ichma-ichlik qo'llab-quvvatlanadi."})

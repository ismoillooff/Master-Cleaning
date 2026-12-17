"""Frequently asked questions (§36)."""

from __future__ import annotations

from django.db import models

from common.enums import FaqCategory
from common.models import ContentModel


class Faq(ContentModel):
    question_uz = models.CharField(max_length=300)
    question_ru = models.CharField(max_length=300, blank=True)

    answer_uz = models.TextField(max_length=4000)
    answer_ru = models.TextField(max_length=4000, blank=True)

    category = models.CharField(
        max_length=20, choices=FaqCategory.choices, default=FaqCategory.GENERAL, db_index=True
    )

    # SET_NULL, not CASCADE: "how long does facade cleaning take" is still a
    # good question after the facade service is archived, and deleting the
    # answer with the service would quietly shrink the FAQ page (§139).
    service = models.ForeignKey(
        "services.Service",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="faqs",
    )

    class Meta:
        verbose_name = "Savol"
        verbose_name_plural = "Savol-javob"
        ordering = ["order", "-created_at"]
        indexes = [
            models.Index(fields=["status", "is_enabled", "order"]),
            models.Index(fields=["category", "order"]),
        ]

    def __str__(self) -> str:
        return self.question_uz

"""
Leads — the most valuable rows in this database (§40).

Everything else on the site exists to produce one of these, so the model is
built around never losing one:

  · The service is a nullable FK AND a text snapshot. Archiving "Fasad
    tozalash" next year must not turn last year's enquiries into rows that no
    longer say what the customer asked for (§139).
  · Nothing is hard-deleted. `deleted_at` hides a lead from the working list
    and keeps the record.
  · Delivery to Telegram is a flag on the row, not a precondition for saving
    it. An outage at 3am costs a notification, never a phone number.

The whole table is personal data, which is why no part of it is reachable from
the public API and the read floor is ADMIN (§109).
"""

from __future__ import annotations

from django.db import models

from common.enums import LeadStatus, Locale
from common.models import SoftDeleteModel, TimeStampedModel, UUIDModel


class Lead(UUIDModel, TimeStampedModel, SoftDeleteModel):
    # ── who ──────────────────────────────────────────────────────────────────
    name = models.CharField(max_length=120)
    # Normalised to +998XXXXXXXXX where possible, so two spellings of the same
    # number are one searchable value (§43).
    phone = models.CharField(max_length=32, db_index=True)
    phone_raw = models.CharField(max_length=64, blank=True, help_text="Foydalanuvchi kiritgan ko'rinish.")

    # ── what ─────────────────────────────────────────────────────────────────
    service = models.ForeignKey(
        "services.Service",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="leads",
    )
    service_name_snapshot = models.CharField(max_length=160, blank=True)

    object_type = models.ForeignKey(
        "services.ObjectType",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="leads",
    )
    object_type_snapshot = models.CharField(max_length=120, blank=True)

    area = models.CharField(max_length=60, blank=True)
    message = models.TextField(max_length=2000, blank=True)
    locale = models.CharField(max_length=5, choices=Locale.choices, default=Locale.UZ)

    # ── where from ───────────────────────────────────────────────────────────
    source_page = models.CharField(max_length=200, blank=True)
    source_section = models.CharField(max_length=80, blank=True)

    utm_source = models.CharField(max_length=120, blank=True)
    utm_medium = models.CharField(max_length=120, blank=True)
    utm_campaign = models.CharField(max_length=160, blank=True)
    utm_content = models.CharField(max_length=160, blank=True)
    utm_term = models.CharField(max_length=160, blank=True)

    # ── handling ─────────────────────────────────────────────────────────────
    status = models.CharField(
        max_length=16, choices=LeadStatus.choices, default=LeadStatus.NEW, db_index=True
    )
    internal_notes = models.TextField(max_length=4000, blank=True)

    delivered = models.BooleanField(
        default=False, help_text="Telegram bildirishnomasi yuborildimi."
    )

    # Kept for duplicate detection and abuse investigation only. Never returned
    # by any serializer.
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        verbose_name = "So'rov"
        verbose_name_plural = "So'rovlar"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["phone"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.name} — {self.phone}"

    @property
    def service_label(self) -> str:
        """What the customer asked for, whatever happened to the service since."""
        if self.service_id and self.service:
            return self.service.title_uz
        return self.service_name_snapshot

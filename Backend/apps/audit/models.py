"""
Who did what, and when (§47).

Deliberately denormalised: `entity_type` and `entity_id` are plain strings
rather than a generic foreign key, so the record survives the thing it
describes. "Nodira deleted the Fasad service" must still read correctly after
that service is gone — which a FK with on_delete=CASCADE would make impossible.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models

from common.enums import AuditAction
from common.models import BaseModel


class AuditLog(BaseModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_entries",
    )
    # Kept alongside the FK so a deleted account does not turn a year of
    # history into rows attributed to nobody.
    actor_label = models.CharField(max_length=160, blank=True)

    action = models.CharField(max_length=20, choices=AuditAction.choices, db_index=True)
    entity_type = models.CharField(max_length=64, db_index=True)
    entity_id = models.CharField(max_length=64, blank=True)
    summary = models.CharField(max_length=255, blank=True)

    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        verbose_name = "Audit yozuvi"
        verbose_name_plural = "Audit jurnali"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"]),
            models.Index(fields=["entity_type", "entity_id"]),
            models.Index(fields=["action", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.actor_label or 'tizim'} — {self.get_action_display()} {self.entity_type}"

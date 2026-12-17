"""
The abstract models every content table is built from.

── WHY UUID PRIMARY KEYS (§14, §108) ────────────────────────────────────────
Sequential integers leak volume — /api/v1/admin/leads/1841/ tells anyone who
sees a URL roughly how many enquiries the business has had — and they make an
id guessable, which turns any missing permission check into a full table read.
UUIDs cost a few bytes and remove the entire category.

── WHY SOFT DELETE IS THE DEFAULT MANAGER (§16) ─────────────────────────────
`objects` returns only rows that are not soft-deleted. A deleted service can
therefore never reappear in a list because someone forgot a filter; getting it
back requires naming `all_objects`, which is deliberate and greppable.
"""

from __future__ import annotations

import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from common.enums import ContentStatus

# ─────────────────────────────────────────────────────────────────────────────
# QUERYSETS / MANAGERS
# ─────────────────────────────────────────────────────────────────────────────


class SoftDeleteQuerySet(models.QuerySet):
    def alive(self):
        return self.filter(deleted_at__isnull=True)

    def dead(self):
        return self.filter(deleted_at__isnull=False)

    def delete(self):
        """Soft delete. `hard_delete()` is the escape hatch, spelled out."""
        return self.update(deleted_at=timezone.now())

    def hard_delete(self):
        return super().delete()

    def restore(self):
        return self.update(deleted_at=None)


class ContentQuerySet(SoftDeleteQuerySet):
    def live(self):
        """
        Exactly what the public API is allowed to see.

        One definition, used by every public view — a new public endpoint
        cannot ship a draft by writing its own `where` clause slightly
        differently (§12).
        """
        return self.alive().filter(status=ContentStatus.PUBLISHED, is_enabled=True)

    def drafts(self):
        return self.alive().filter(status=ContentStatus.DRAFT)

    def ordered(self):
        return self.order_by("order", "-created_at")


class AliveManager(models.Manager.from_queryset(SoftDeleteQuerySet)):
    """Default manager: soft-deleted rows are simply not there."""

    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


class AllObjectsManager(models.Manager.from_queryset(SoftDeleteQuerySet)):
    """Includes soft-deleted rows. Used by the trash/restore endpoints only."""


class ContentManager(models.Manager.from_queryset(ContentQuerySet)):
    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


class AllContentManager(models.Manager.from_queryset(ContentQuerySet)):
    pass


# ─────────────────────────────────────────────────────────────────────────────
# ABSTRACT MODELS
# ─────────────────────────────────────────────────────────────────────────────


class UUIDModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    class Meta:
        abstract = True


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class AuthoredModel(models.Model):
    """
    Who touched this row last.

    Written by the view from `request.user` and never accepted from the
    request body — a client that could set `created_by` could forge an audit
    trail (§107).
    """

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        editable=False,
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        editable=False,
    )

    class Meta:
        abstract = True


class SoftDeleteModel(models.Model):
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True, editable=False)

    objects = AliveManager()
    all_objects = AllObjectsManager()

    class Meta:
        abstract = True

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None

    def delete(self, using=None, keep_parents=False):  # noqa: D102
        self.deleted_at = timezone.now()
        self.save(update_fields=["deleted_at", "updated_at"])
        return (0, {})

    def hard_delete(self, using=None, keep_parents=False):
        return super().delete(using=using, keep_parents=keep_parents)

    def restore(self):
        self.deleted_at = None
        self.save(update_fields=["deleted_at", "updated_at"])


class PublishableModel(models.Model):
    """
    Draft → published → archived, plus a kill switch (§15).

    `is_enabled` is separate from `status` because they answer different
    questions: status is where a piece of content is in its editorial life,
    is_enabled is "show this right now, yes or no". Hiding a published section
    for an afternoon should not demote it to a draft and lose that distinction.

    `published_at` records when it first went live. It is not a schedule —
    scheduled publishing is deliberately out of scope for this phase, so
    nothing reads this field as a gate.
    """

    status = models.CharField(
        max_length=16,
        choices=ContentStatus.choices,
        default=ContentStatus.DRAFT,
        db_index=True,
    )
    is_enabled = models.BooleanField(default=True, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        abstract = True

    @property
    def is_live(self) -> bool:
        return (
            self.status == ContentStatus.PUBLISHED
            and self.is_enabled
            and getattr(self, "deleted_at", None) is None
        )


class OrderedModel(models.Model):
    order = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        abstract = True
        ordering = ["order", "-created_at"]


class BaseModel(UUIDModel, TimeStampedModel):
    """UUID + timestamps. For rows that are neither published nor ordered."""

    class Meta:
        abstract = True


class ContentModel(UUIDModel, TimeStampedModel, AuthoredModel, SoftDeleteModel, PublishableModel, OrderedModel):
    """
    The full content row: identity, timestamps, attribution, soft delete,
    publishing state and manual ordering.

    Everything an editor manages inherits this, which is what makes one
    permission class, one publish action and one trash view work across every
    content type.
    """

    objects = ContentManager()
    all_objects = AllContentManager()

    class Meta:
        abstract = True
        ordering = ["order", "-created_at"]

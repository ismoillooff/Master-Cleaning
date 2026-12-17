"""
The publishing workflow (§89, §100).

Every status change goes through here rather than through a bare
`obj.status = "published"; obj.save()`, because four things have to happen
together and in order: the row changes, `published_at` is stamped once and only
once, the action is audited, and the public cache generation is retired. Doing
that in a view means doing it correctly in every view.
"""

from __future__ import annotations

from django.db import transaction
from django.utils import timezone

from apps.audit import services as audit
from common.cache import invalidate_public_cache
from common.enums import AuditAction, ContentStatus

from . import revalidate

# status -> the audit action that describes arriving at it
_ACTION_FOR_STATUS = {
    ContentStatus.PUBLISHED: AuditAction.PUBLISH,
    ContentStatus.DRAFT: AuditAction.UNPUBLISH,
    ContentStatus.ARCHIVED: AuditAction.ARCHIVE,
}


def label_for(obj) -> str:
    """A human-readable name for the audit summary, whatever the model is."""
    for attribute in ("title_uz", "name_uz", "name", "question_uz", "slug", "label_uz"):
        value = getattr(obj, attribute, None)
        if value:
            return str(value)
    # Join rows and blocks have no title of their own; their __str__ says what
    # they are, which reads better in the log than a bare UUID.
    return str(obj)


def affects_public(obj, *, was_live: bool = False) -> bool:
    """
    Can a change to this row change what a visitor sees?

    Rows with a publishing lifecycle answer for themselves. Rows without one —
    a media asset, an SEO record, a gallery join, a content block — have no
    draft state at all: if they exist, the public side is already reading them,
    so any edit is a public change.
    """
    if not hasattr(obj, "is_live"):
        return True
    return was_live or bool(obj.is_live)


def content_changed(entity: str = "content", *, paths: list[str] | None = None) -> None:
    """
    Public content changed: retire the cache generation and tell the frontend.

    Safe to call more often than strictly necessary — an extra cache generation
    costs one repopulated read, a missed one shows a stale page for as long as
    the TTL lasts.
    """
    invalidate_public_cache()
    revalidate.trigger(entity, paths=paths)


@transaction.atomic
def set_status(obj, status: str, *, user=None, request=None, entity: str | None = None):
    """
    Move one row to `status`, atomically, with the side effects it implies.

    `published_at` is stamped the first time a row goes live and never
    rewritten: it answers "since when has this been public", and a value that
    changed on every re-publish would answer nothing.
    """
    entity = entity or obj._meta.model_name
    previous = obj.status
    obj.status = status

    fields = ["status", "updated_at"]
    if status == ContentStatus.PUBLISHED and obj.published_at is None:
        obj.published_at = timezone.now()
        fields.append("published_at")
    if user is not None and hasattr(obj, "updated_by"):
        obj.updated_by = user
        fields.append("updated_by")

    obj.save(update_fields=fields)

    if previous != status:
        audit.record(
            user=user,
            action=_ACTION_FOR_STATUS.get(status, AuditAction.UPDATE),
            entity_type=entity,
            entity_id=obj.pk,
            summary=label_for(obj),
            request=request,
        )

    # A draft becoming public and a published row being retired both change
    # what visitors see; a draft edited into another draft does not.
    if ContentStatus.PUBLISHED in (previous, status):
        content_changed(entity)

    return obj


@transaction.atomic
def soft_delete(obj, *, user=None, request=None, entity: str | None = None):
    entity = entity or obj._meta.model_name
    public = affects_public(obj, was_live=getattr(obj, "is_live", False))
    # Soft for anything inheriting SoftDeleteModel; a plain join row (gallery
    # membership, a content block) really is removed, which is correct — it is
    # a relationship, not a record worth keeping.
    obj.delete()
    audit.record(
        user=user,
        action=AuditAction.DELETE,
        entity_type=entity,
        entity_id=obj.pk,
        summary=label_for(obj),
        request=request,
    )
    if public:
        content_changed(entity)
    return obj


@transaction.atomic
def restore(obj, *, user=None, request=None, entity: str | None = None):
    entity = entity or obj._meta.model_name
    obj.restore()
    audit.record(
        user=user,
        action=AuditAction.RESTORE,
        entity_type=entity,
        entity_id=obj.pk,
        summary=label_for(obj),
        request=request,
    )
    if affects_public(obj):
        content_changed(entity)
    return obj


@transaction.atomic
def reorder(queryset, items: list[dict], *, user=None, request=None, entity: str | None = None) -> int:
    """
    Apply a whole `[{id, order}, …]` payload or none of it (§119).

    Ids are resolved through the caller's queryset, so a payload cannot reorder
    rows the user is not allowed to see — and unknown ids are reported rather
    than silently skipped, because a half-applied order is worse than a
    rejected one.
    """
    wanted = {str(item["id"]): item["order"] for item in items}
    rows = list(queryset.filter(pk__in=list(wanted.keys())))

    found = {str(row.pk) for row in rows}
    missing = set(wanted) - found
    if missing:
        from rest_framework import serializers as drf_serializers

        raise drf_serializers.ValidationError(
            {"items": [f"Topilmadi yoki ruxsat yo'q: {', '.join(sorted(missing))}"]}
        )

    for row in rows:
        row.order = wanted[str(row.pk)]

    model = queryset.model
    # `all_objects` where there is one (content rows), the plain manager
    # otherwise (gallery joins, blocks, page sections).
    manager = getattr(model, "all_objects", model._default_manager)
    updated = manager.bulk_update(rows, ["order"]) if rows else 0

    audit.record(
        user=user,
        action=AuditAction.REORDER,
        entity_type=entity or model._meta.model_name,
        summary=f"{len(rows)} ta element",
        request=request,
    )
    content_changed(entity or model._meta.model_name)
    return updated if isinstance(updated, int) else len(rows)

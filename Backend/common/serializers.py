"""
Serializer building blocks shared by every app (§49, §111).

The public/admin split is a hard rule here: a public serializer names the
fields it exposes and resolves them into one language, an admin serializer
carries both languages plus the editorial metadata. They are never the same
class with a flag, because a flag is one `if` away from leaking `internal_notes`
to the website.
"""

from __future__ import annotations

from django.conf import settings
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from common.enums import ContentStatus
from common.permissions import can_publish
from common.utils import localized


@extend_schema_field(OpenApiTypes.STR)
class LocalizedField(serializers.Field):
    """
    Renders `title_uz` / `title_ru` as a single `title`, in the requested
    language, with a fallback to Uzbek (§112).

    The frontend therefore never inspects a language suffix, and adding a third
    language does not touch a single component.
    """

    def __init__(self, base: str | None = None, **kwargs):
        kwargs["read_only"] = True
        kwargs["source"] = "*"
        self.base = base
        super().__init__(**kwargs)

    def bind(self, field_name, parent):
        super().bind(field_name, parent)
        if self.base is None:
            self.base = field_name

    def to_representation(self, instance) -> str:
        locale = self.context.get("locale") or settings.DEFAULT_CONTENT_LANGUAGE
        return localized(instance, self.base, locale)


class PublicSerializer(serializers.ModelSerializer):
    """Marker base: everything inheriting it is safe to serve unauthenticated."""


class PublishGuardMixin:
    """
    Enforces "an editor writes drafts, an admin publishes" (§7).

    Implemented on the serializer rather than only on the publish action, so
    the rule also holds for a plain `PATCH {"status": "published"}` — which is
    how it would otherwise be bypassed.
    """

    def validate_status(self, value):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if can_publish(user):
            return value

        if self.instance is None:
            if value != ContentStatus.DRAFT:
                raise serializers.ValidationError(
                    "Muharrir faqat qoralama yarata oladi. Nashr qilishni administrator bajaradi."
                )
            return value

        if value != self.instance.status:
            raise serializers.ValidationError(
                "Holatni o'zgartirish uchun administrator huquqi kerak."
            )
        return value


class AdminModelSerializer(PublishGuardMixin, serializers.ModelSerializer):
    """
    Base for every admin write serializer.

    `created_by` / `updated_by` are not declared as fields anywhere: they are
    set from `request.user` in the viewset, so a client cannot claim to be
    someone else (§107).
    """

    class Meta:
        abstract = True


class ReorderItemSerializer(serializers.Serializer):
    """One `{id, order}` pair from a reorder payload (§119)."""

    id = serializers.UUIDField()
    order = serializers.IntegerField(min_value=0, max_value=100_000)


class ReorderSerializer(serializers.Serializer):
    items = ReorderItemSerializer(many=True, allow_empty=False)

    def validate_items(self, value):
        if len(value) > 500:
            raise serializers.ValidationError("Bir vaqtda 500 tadan ko'p element bo'lmasin.")
        ids = [item["id"] for item in value]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Ro'yxatda takrorlangan id bor.")
        return value


class BulkStatusSerializer(serializers.Serializer):
    """Publish or unpublish several rows at once (§120)."""

    ids = serializers.ListField(
        child=serializers.UUIDField(), allow_empty=False, max_length=200
    )
    status = serializers.ChoiceField(choices=ContentStatus.choices)


class SuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField(default=True)
    detail = serializers.CharField(required=False)

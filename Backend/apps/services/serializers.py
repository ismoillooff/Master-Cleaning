from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from apps.seo.serializers import SEO_ADMIN_FIELDS
from common.serializers import AdminModelSerializer, LocalizedField
from common.validators import sanitize_html, unique_slug, validate_slug_value

from .blocks import validate_block_data
from .models import ObjectType, Service, ServiceBlock, ServiceImage, ServiceInclusion

# ─────────────────────────────────────────────────────────────────────────────
# OBJECT TYPES
# ─────────────────────────────────────────────────────────────────────────────


class PublicObjectTypeSerializer(serializers.ModelSerializer):
    title = LocalizedField()
    image = MediaRefSerializer(read_only=True)

    class Meta:
        model = ObjectType
        fields = ["id", "title", "image"]


class ObjectTypeAdminSerializer(AdminModelSerializer):
    title = LocalizedField()
    image_detail = MediaRefSerializer(source="image", read_only=True)

    class Meta:
        model = ObjectType
        fields = [
            "id", "title", "title_uz", "title_ru", "image", "image_detail",
            "order", "status", "is_enabled", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "title", "image_detail", "created_at", "updated_at"]


# ─────────────────────────────────────────────────────────────────────────────
# INCLUSIONS / GALLERY / BLOCKS
# ─────────────────────────────────────────────────────────────────────────────


class PublicInclusionSerializer(serializers.ModelSerializer):
    title = LocalizedField()

    class Meta:
        model = ServiceInclusion
        fields = ["id", "title"]


class InclusionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceInclusion
        fields = ["id", "title_uz", "title_ru", "order", "is_enabled"]
        # `id` stays writable so a nested update can match an existing row
        # instead of deleting and recreating it — which would reset ordering
        # and lose nothing but look like data loss in the audit log.
        extra_kwargs = {"id": {"read_only": False, "required": False}}


class PublicServiceImageSerializer(serializers.ModelSerializer):
    media = MediaRefSerializer(read_only=True)

    class Meta:
        model = ServiceImage
        fields = ["id", "media", "order"]


class ServiceImageAdminSerializer(serializers.ModelSerializer):
    media_detail = MediaRefSerializer(source="media", read_only=True)

    class Meta:
        model = ServiceImage
        fields = ["id", "service", "media", "media_detail", "order"]


class ServiceBlockSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceBlock
        fields = ["id", "service", "block_type", "order", "is_enabled", "data"]

    def validate(self, attrs):
        block_type = attrs.get("block_type", getattr(self.instance, "block_type", None))
        data = attrs.get("data", getattr(self.instance, "data", {}))
        try:
            attrs["data"] = validate_block_data(block_type, data)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(
                exc.message_dict if hasattr(exc, "message_dict") else list(exc.messages)
            ) from exc
        return attrs


class PublicServiceBlockSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceBlock
        fields = ["id", "block_type", "order", "data"]


# ─────────────────────────────────────────────────────────────────────────────
# SERVICE
# ─────────────────────────────────────────────────────────────────────────────


class PublicServiceListSerializer(serializers.ModelSerializer):
    """
    The card shape — everything a listing needs and nothing it does not.

    The full description and the gallery are deliberately absent: sending them
    for eight services makes the services index several times heavier for
    content no visitor sees until they open one (§110).
    """

    title = LocalizedField()
    short_title = LocalizedField()
    summary = LocalizedField()
    image = MediaRefSerializer(source="main_image", read_only=True)

    class Meta:
        model = Service
        fields = [
            "id", "slug", "code_key", "number", "layout",
            "title", "short_title", "summary", "image", "featured", "order",
        ]


class PublicServiceDetailSerializer(PublicServiceListSerializer):
    description = LocalizedField()
    seo_title = LocalizedField()
    meta_description = LocalizedField()
    inclusions = serializers.SerializerMethodField()
    object_types = serializers.SerializerMethodField()
    gallery = serializers.SerializerMethodField()
    blocks = serializers.SerializerMethodField()

    class Meta(PublicServiceListSerializer.Meta):
        fields = PublicServiceListSerializer.Meta.fields + [
            "description", "inclusions", "object_types", "gallery", "blocks",
            "seo_title", "meta_description", "robots_index",
        ]

    def get_inclusions(self, obj) -> list:
        rows = [row for row in obj.inclusions.all() if row.is_enabled]
        return PublicInclusionSerializer(rows, many=True, context=self.context).data

    def get_object_types(self, obj) -> list:
        rows = [row for row in obj.object_types.all() if row.is_live]
        return PublicObjectTypeSerializer(rows, many=True, context=self.context).data

    def get_gallery(self, obj) -> list:
        return PublicServiceImageSerializer(obj.gallery.all(), many=True, context=self.context).data

    def get_blocks(self, obj) -> list:
        rows = [row for row in obj.blocks.all() if row.is_enabled]
        return PublicServiceBlockSerializer(rows, many=True, context=self.context).data


class ServiceListAdminSerializer(AdminModelSerializer):
    """Admin table row — no description, no blocks (§110)."""

    main_image_detail = MediaRefSerializer(source="main_image", read_only=True)
    inclusion_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Service
        fields = [
            "id", "slug", "code_key", "number", "layout",
            "title_uz", "title_ru", "short_title_uz", "short_title_ru",
            "main_image_detail", "featured", "order", "status", "is_enabled",
            "inclusion_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "main_image_detail", "inclusion_count", "created_at", "updated_at"]


class ServiceAdminSerializer(AdminModelSerializer):
    """
    Full read/write for one service.

    Inclusions are nested because they are a short, ordered list an editor
    edits together with the service; gallery images and content blocks are NOT,
    because they involve media relations and per-type schemas that deserve
    their own endpoints and their own error messages (§50).
    """

    inclusions = InclusionAdminSerializer(many=True, required=False)
    main_image_detail = MediaRefSerializer(source="main_image", read_only=True)
    gallery = PublicServiceImageSerializer(many=True, read_only=True)
    blocks = ServiceBlockSerializer(many=True, read_only=True)

    class Meta:
        model = Service
        fields = [
            "id", "slug", "code_key", "number", "layout",
            "title_uz", "title_ru",
            "short_title_uz", "short_title_ru",
            "summary_uz", "summary_ru",
            "description_uz", "description_ru",
            "main_image", "main_image_detail",
            "object_types", "inclusions", "gallery", "blocks",
            "featured", "order", "status", "is_enabled", "published_at",
            *SEO_ADMIN_FIELDS,
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "main_image_detail", "gallery", "blocks", "published_at",
            "created_at", "updated_at",
        ]
        # Optional on input: an omitted slug is derived from the Uzbek title in
        # `validate()`. It is still unique and still validated when supplied.
        extra_kwargs = {"slug": {"required": False}}

    # ── validation ───────────────────────────────────────────────────────────

    def validate_slug(self, value: str) -> str:
        try:
            validate_slug_value(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate_description_uz(self, value: str) -> str:
        return sanitize_html(value)

    def validate_description_ru(self, value: str) -> str:
        return sanitize_html(value)

    def validate(self, attrs):
        # A service with no slug gets one from its Uzbek title. An existing
        # slug is never regenerated — see `unique_slug` for why (§83).
        if not attrs.get("slug") and self.instance is None:
            attrs["slug"] = unique_slug(Service, attrs.get("title_uz", ""), instance=None)
        if attrs.get("code_key") == "":
            attrs["code_key"] = None
        return attrs

    # ── nested writes, in one transaction (§100) ─────────────────────────────

    def _sync_inclusions(self, service: Service, rows: list[dict]) -> None:
        existing = {str(row.pk): row for row in service.inclusions.all()}
        seen: set[str] = set()

        for index, payload in enumerate(rows):
            identifier = str(payload.get("id") or "")
            payload.setdefault("order", index)
            if identifier and identifier in existing:
                row = existing[identifier]
                for field in ("title_uz", "title_ru", "order", "is_enabled"):
                    if field in payload:
                        setattr(row, field, payload[field])
                row.save()
                seen.add(identifier)
            else:
                payload.pop("id", None)
                created = ServiceInclusion.objects.create(service=service, **payload)
                seen.add(str(created.pk))

        # Anything the client did not send back was removed in the editor.
        stale = set(existing) - seen
        if stale:
            ServiceInclusion.objects.filter(pk__in=stale).delete()

    @transaction.atomic
    def create(self, validated_data):
        inclusions = validated_data.pop("inclusions", [])
        object_types = validated_data.pop("object_types", None)
        service = super().create(validated_data)
        if object_types is not None:
            service.object_types.set(object_types)
        if inclusions:
            self._sync_inclusions(service, inclusions)
        return service

    @transaction.atomic
    def update(self, instance, validated_data):
        inclusions = validated_data.pop("inclusions", None)
        object_types = validated_data.pop("object_types", None)
        service = super().update(instance, validated_data)
        if object_types is not None:
            service.object_types.set(object_types)
        if inclusions is not None:
            self._sync_inclusions(service, inclusions)
        return service

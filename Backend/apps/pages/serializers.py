from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.seo.serializers import SEO_ADMIN_FIELDS
from common.serializers import AdminModelSerializer, LocalizedField
from common.validators import unique_slug

from .models import Page, PageSection, ProcessStep, Stat
from .sections import validate_section_data

# ── stats & process ──────────────────────────────────────────────────────────


class PublicStatSerializer(serializers.ModelSerializer):
    value = LocalizedField()
    label = LocalizedField()

    class Meta:
        model = Stat
        fields = ["id", "value", "label", "count_to", "suffix", "order"]


class StatAdminSerializer(AdminModelSerializer):
    class Meta:
        model = Stat
        fields = [
            "id", "value_uz", "value_ru", "label_uz", "label_ru",
            "count_to", "suffix", "order", "status", "is_enabled",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class PublicProcessStepSerializer(serializers.ModelSerializer):
    title = LocalizedField()
    description = LocalizedField()

    class Meta:
        model = ProcessStep
        fields = ["id", "number", "title", "description", "order"]


class ProcessStepAdminSerializer(AdminModelSerializer):
    class Meta:
        model = ProcessStep
        fields = [
            "id", "number", "title_uz", "title_ru",
            "description_uz", "description_ru",
            "order", "status", "is_enabled", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


# ── sections ─────────────────────────────────────────────────────────────────


class PublicPageSectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageSection
        fields = ["id", "section_type", "order", "data"]


class PageSectionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageSection
        fields = ["id", "page", "section_type", "order", "is_enabled", "data"]

    def validate(self, attrs):
        section_type = attrs.get("section_type", getattr(self.instance, "section_type", None))
        data = attrs.get("data", getattr(self.instance, "data", {}))
        try:
            attrs["data"] = validate_section_data(section_type, data)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(
                exc.message_dict if hasattr(exc, "message_dict") else list(exc.messages)
            ) from exc
        return attrs


# ── pages ────────────────────────────────────────────────────────────────────


class PublicPageSerializer(serializers.ModelSerializer):
    title = LocalizedField()
    seo_title = LocalizedField()
    meta_description = LocalizedField()
    sections = serializers.SerializerMethodField()

    class Meta:
        model = Page
        fields = [
            "id", "slug", "code_key", "title", "sections",
            "seo_title", "meta_description", "robots_index",
        ]

    def get_sections(self, obj) -> list:
        rows = [row for row in obj.sections.all() if row.is_enabled]
        return PublicPageSectionSerializer(rows, many=True, context=self.context).data


class PageAdminSerializer(AdminModelSerializer):
    sections = PageSectionAdminSerializer(many=True, read_only=True)

    class Meta:
        model = Page
        fields = [
            "id", "slug", "code_key", "title_uz", "title_ru", "sections",
            "order", "status", "is_enabled", "published_at",
            *SEO_ADMIN_FIELDS,
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "sections", "published_at", "created_at", "updated_at"]
        # Derived from the title when omitted — see `validate()`.
        extra_kwargs = {"slug": {"required": False}}

    def validate(self, attrs):
        if not attrs.get("slug") and self.instance is None:
            attrs["slug"] = unique_slug(Page, attrs.get("title_uz", ""), instance=None)
        if attrs.get("code_key") == "":
            attrs["code_key"] = None
        return attrs

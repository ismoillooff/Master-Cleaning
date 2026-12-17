from __future__ import annotations

from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from common.serializers import LocalizedField
from common.validators import validate_external_url

from .models import SeoEntry

# Field lists reused by every entity that inherits SeoFieldsMixin, so a new
# SEO field is added in one place rather than in six serializers.
SEO_ADMIN_FIELDS = [
    "seo_title_uz",
    "seo_title_ru",
    "meta_description_uz",
    "meta_description_ru",
    "og_title_uz",
    "og_title_ru",
    "og_description_uz",
    "og_description_ru",
    "og_image",
    "canonical_url",
    "robots_index",
]


class PublicSeoSerializer(serializers.Serializer):
    """
    Resolved SEO for one page, in one language (§112).

    Falls back through og_* → seo_* → nothing, so the frontend can render
    `<meta property="og:title">` without three levels of `??`.
    """

    title = LocalizedField(base="seo_title")
    description = LocalizedField(base="meta_description")
    canonical_url = serializers.CharField()
    robots_index = serializers.BooleanField()
    og_title = serializers.SerializerMethodField()
    og_description = serializers.SerializerMethodField()
    og_image = serializers.SerializerMethodField()

    def get_og_title(self, obj) -> str:
        from common.utils import localized

        locale = self.context.get("locale", "uz")
        return localized(obj, "og_title", locale) or localized(obj, "seo_title", locale)

    def get_og_description(self, obj) -> str:
        from common.utils import localized

        locale = self.context.get("locale", "uz")
        return localized(obj, "og_description", locale) or localized(
            obj, "meta_description", locale
        )

    def get_og_image(self, obj) -> dict | None:
        if not obj.og_image_id or obj.og_image is None:
            return None
        return MediaRefSerializer(obj.og_image, context=self.context).data


class SeoEntryAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = SeoEntry
        fields = ["id", "path", "note", *SEO_ADMIN_FIELDS, "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_path(self, value: str) -> str:
        path = (value or "").strip()
        if not path.startswith("/"):
            raise serializers.ValidationError("Yo'l `/` bilan boshlanishi kerak.")
        if path.startswith("//"):
            raise serializers.ValidationError("`//` bilan boshlanadigan yo'l ruxsat etilmaydi.")
        return path

    def validate_canonical_url(self, value: str) -> str:
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            validate_external_url(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

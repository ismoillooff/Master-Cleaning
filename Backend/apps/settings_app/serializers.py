from __future__ import annotations

from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from common.serializers import LocalizedField
from common.validators import normalize_phone, validate_phone

from .models import SiteSettings


class PublicSiteSettingsSerializer(serializers.ModelSerializer):
    """
    What the website is allowed to know (§57).

    An explicit field list rather than `exclude`, because `exclude` silently
    starts publishing whatever field is added next.
    """

    address = LocalizedField()
    working_hours = LocalizedField()
    footer_tagline = LocalizedField()
    copyright = LocalizedField(base="copyright")
    default_seo_title = LocalizedField()
    default_seo_description = LocalizedField()
    hero_title = LocalizedField()
    hero_subtitle = LocalizedField()
    hero_cta_label = LocalizedField()

    logo = MediaRefSerializer(read_only=True)
    favicon = MediaRefSerializer(read_only=True)
    default_og_image = MediaRefSerializer(read_only=True)
    hero_poster = MediaRefSerializer(read_only=True)

    class Meta:
        model = SiteSettings
        fields = [
            "company_name",
            "phone_primary",
            "phone_secondary",
            "email",
            "address",
            "working_hours",
            "telegram_url",
            "instagram_url",
            "youtube_url",
            "facebook_url",
            "default_seo_title",
            "default_seo_description",
            "logo",
            "favicon",
            "default_og_image",
            "hero_enabled",
            "hero_video_url",
            "hero_poster",
            "hero_title",
            "hero_subtitle",
            "hero_cta_label",
            "footer_tagline",
            "copyright",
            "marquee_enabled",
            "marquee_speed",
        ]


class SiteSettingsAdminSerializer(serializers.ModelSerializer):
    logo_detail = MediaRefSerializer(source="logo", read_only=True)
    favicon_detail = MediaRefSerializer(source="favicon", read_only=True)
    hero_poster_detail = MediaRefSerializer(source="hero_poster", read_only=True)
    default_og_image_detail = MediaRefSerializer(source="default_og_image", read_only=True)
    updated_by_name = serializers.CharField(source="updated_by.full_name", read_only=True, default="")

    class Meta:
        model = SiteSettings
        exclude = ["singleton", "updated_by"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def _clean_phone(self, value: str) -> str:
        from django.core.exceptions import ValidationError as DjangoValidationError

        if not value.strip():
            return ""
        try:
            validate_phone(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return normalize_phone(value)

    def validate_phone_primary(self, value: str) -> str:
        return self._clean_phone(value)

    def validate_phone_secondary(self, value: str) -> str:
        return self._clean_phone(value)

from __future__ import annotations

from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from common.serializers import AdminModelSerializer, LocalizedField

from .models import Partner


class PublicPartnerSerializer(serializers.ModelSerializer):
    """Marquee entry (§53). Admin-only fields — status, notes — are absent."""

    description = LocalizedField()
    category = LocalizedField()
    logo = MediaRefSerializer(read_only=True)

    class Meta:
        model = Partner
        fields = [
            "id",
            "name",
            "logo",
            "website",
            "description",
            "category",
            "row",
            "featured",
            "order",
            "logo_scale",
            "logo_max_width",
            "logo_max_height",
            "monochrome",
        ]


class PartnerAdminSerializer(AdminModelSerializer):
    logo_detail = MediaRefSerializer(source="logo", read_only=True)
    is_public_ready = serializers.BooleanField(read_only=True)

    class Meta:
        model = Partner
        fields = [
            "id",
            "name",
            "logo",
            "logo_detail",
            "website",
            "description_uz",
            "description_ru",
            "category_uz",
            "category_ru",
            "row",
            "featured",
            "order",
            "logo_scale",
            "logo_max_width",
            "logo_max_height",
            "monochrome",
            "status",
            "is_enabled",
            "is_public_ready",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id", "logo_detail", "is_public_ready", "published_at", "created_at", "updated_at",
        ]

    def validate_logo_scale(self, value):
        from django.core.exceptions import ValidationError as DjangoValidationError

        from common.validators import validate_logo_scale

        try:
            validate_logo_scale(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", None))
        logo = attrs.get("logo", getattr(self.instance, "logo", None))
        if status == "published" and logo is None:
            raise serializers.ValidationError(
                {"logo": ["Logotipsiz hamkorni nashr qilib bo'lmaydi — strip'da bo'sh joy qoladi."]}
            )
        return attrs

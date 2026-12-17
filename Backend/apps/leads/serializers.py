from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.services.models import ObjectType, Service
from common.enums import LeadStatus, Locale
from common.validators import normalize_phone, validate_phone

from .models import Lead


class LeadSubmitSerializer(serializers.Serializer):
    """
    The public enquiry form (§41).

    A `Serializer`, not a `ModelSerializer`, and that is the point: the model
    has `status`, `internal_notes`, `delivered` and `ip_address` on it, and a
    ModelSerializer with `exclude` would start accepting the next field someone
    adds. This lists exactly what a visitor may send and nothing else.
    """

    name = serializers.CharField(max_length=120, min_length=2, trim_whitespace=True)
    phone = serializers.CharField(max_length=64)

    service = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Service.objects.live(),
        required=False,
        allow_null=True,
    )
    object_type = serializers.PrimaryKeyRelatedField(
        queryset=ObjectType.objects.live(), required=False, allow_null=True
    )
    object_type_text = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")

    area = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    message = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    locale = serializers.ChoiceField(choices=Locale.choices, required=False, default=Locale.UZ)

    source_page = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    source_section = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")

    utm_source = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    utm_medium = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    utm_campaign = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    utm_content = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    utm_term = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")

    # Honeypot: a real form leaves this empty because it is hidden. A bot fills
    # every input it finds. Named `company` because that is what a bot expects
    # to be worth filling in (§42).
    company = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_name(self, value: str) -> str:
        name = value.strip()
        if len(name) < 2:
            raise serializers.ValidationError("Ismni to'liq kiriting.")
        return name

    def validate_phone(self, value: str) -> str:
        try:
            validate_phone(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value.strip()

    def to_lead_fields(self) -> dict:
        """Map validated input onto model fields, taking the snapshots (§40)."""
        data = self.validated_data
        service = data.get("service")
        object_type = data.get("object_type")

        return {
            "name": data["name"],
            "phone": normalize_phone(data["phone"]),
            "phone_raw": data["phone"][:64],
            "service": service,
            "service_name_snapshot": service.title_uz if service else "",
            "object_type": object_type,
            "object_type_snapshot": (
                object_type.title_uz if object_type else data.get("object_type_text", "")
            ),
            "area": data.get("area", ""),
            "message": data.get("message", ""),
            "locale": data.get("locale", Locale.UZ),
            "source_page": data.get("source_page", ""),
            "source_section": data.get("source_section", ""),
            "utm_source": data.get("utm_source", ""),
            "utm_medium": data.get("utm_medium", ""),
            "utm_campaign": data.get("utm_campaign", ""),
            "utm_content": data.get("utm_content", ""),
            "utm_term": data.get("utm_term", ""),
        }


class LeadSubmitResponseSerializer(serializers.Serializer):
    """
    What a visitor gets back.

    An id and a confirmation — no status, no internal fields, nothing that
    describes how the office works (§41, §78).
    """

    success = serializers.BooleanField(default=True)
    id = serializers.UUIDField()
    message = serializers.CharField()


class LeadListSerializer(serializers.ModelSerializer):
    """
    The admin table row (§110).

    `service_label` is a string rather than a nested Service object: a list of
    fifty leads does not need fifty copies of a service's description, SEO
    fields and image.
    """

    service_label = serializers.CharField(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Lead
        fields = [
            "id", "name", "phone", "service_label", "object_type_snapshot",
            "area", "status", "status_label", "locale", "source_page",
            "delivered", "created_at",
        ]
        read_only_fields = fields


class LeadDetailSerializer(serializers.ModelSerializer):
    service_label = serializers.CharField(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Lead
        fields = [
            "id", "name", "phone", "phone_raw",
            "service", "service_label", "object_type", "object_type_snapshot",
            "area", "message", "locale",
            "source_page", "source_section",
            "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
            "status", "status_label", "internal_notes", "delivered",
            "created_at", "updated_at",
        ]
        # Everything the visitor sent is immutable: a lead is a record of what
        # was received, and an office editing the customer's own words would
        # make it useless as one. Only status and notes are writable.
        read_only_fields = [
            "id", "name", "phone", "phone_raw", "service", "service_label",
            "object_type", "object_type_snapshot", "area", "message", "locale",
            "source_page", "source_section",
            "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
            "status_label", "delivered", "created_at", "updated_at",
        ]
        # ip_address is deliberately absent from `fields` — it is kept for
        # duplicate detection, not for display (§109).


class LeadStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=LeadStatus.choices)

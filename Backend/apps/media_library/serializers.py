from __future__ import annotations

from rest_framework import serializers

from common.utils import absolute_url, localized
from common.validators import validate_upload

from .models import MediaAsset
from .services import usages


class MediaRefSerializer(serializers.ModelSerializer):
    """
    How an image appears inside public content (§113).

    Absolute URLs, intrinsic dimensions so the frontend can reserve space
    before the file loads, the focal point so it can crop safely, and alt text
    already resolved into the requested language. No checksum, no uploader, no
    file size — none of which a visitor's browser has any use for.
    """

    url = serializers.SerializerMethodField()
    thumbnail = serializers.SerializerMethodField()
    alt = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = ["id", "url", "thumbnail", "width", "height", "alt", "focal_x", "focal_y"]

    def get_url(self, obj) -> str | None:
        return absolute_url(self.context.get("request"), obj.url)

    def get_thumbnail(self, obj) -> str | None:
        return absolute_url(self.context.get("request"), obj.thumbnail_url)

    def get_alt(self, obj) -> str:
        locale = self.context.get("locale", "uz")
        return localized(obj, "alt", locale) or obj.title or ""


class MediaAssetSerializer(serializers.ModelSerializer):
    """The admin view of an asset: everything, including both languages."""

    url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True, default="")

    class Meta:
        model = MediaAsset
        fields = [
            "id",
            "url",
            "thumbnail_url",
            "media_type",
            "original_filename",
            "mime_type",
            "file_size",
            "width",
            "height",
            "title",
            "alt_uz",
            "alt_ru",
            "caption_uz",
            "caption_ru",
            "focal_x",
            "focal_y",
            "uploaded_by_name",
            "created_at",
            "updated_at",
            "deleted_at",
        ]
        read_only_fields = [
            "id",
            "url",
            "thumbnail_url",
            "original_filename",
            "mime_type",
            "file_size",
            "width",
            "height",
            "uploaded_by_name",
            "created_at",
            "updated_at",
            "deleted_at",
        ]

    def get_url(self, obj) -> str | None:
        return absolute_url(self.context.get("request"), obj.url)

    def get_thumbnail_url(self, obj) -> str | None:
        return absolute_url(self.context.get("request"), obj.thumbnail_url)

    def validate_focal_x(self, value: float) -> float:
        return self._validate_focal(value, "focal_x")

    def validate_focal_y(self, value: float) -> float:
        return self._validate_focal(value, "focal_y")

    @staticmethod
    def _validate_focal(value: float, name: str) -> float:
        if not 0.0 <= float(value) <= 1.0:
            raise serializers.ValidationError(f"{name} 0 va 1 orasida bo'lishi kerak.")
        return float(value)


class MediaUploadSerializer(serializers.Serializer):
    """
    Upload endpoint input.

    `file` is validated by `validate_upload`, which checks size, extension,
    declared type AND the leading bytes — the last of those being the only one
    a determined uploader cannot forge (§29, §80).
    """

    file = serializers.FileField()
    title = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    alt_uz = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    alt_ru = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    caption_uz = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    caption_ru = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    media_type = serializers.ChoiceField(
        choices=MediaAsset._meta.get_field("media_type").choices, required=False
    )

    def validate_file(self, value):
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            self.context["detected_mime"] = validate_upload(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value


class MediaUsageSerializer(serializers.Serializer):
    model = serializers.CharField()
    model_key = serializers.CharField()
    field = serializers.CharField()
    count = serializers.IntegerField()
    examples = serializers.ListField(child=serializers.CharField())


class MediaAssetDetailSerializer(MediaAssetSerializer):
    """Detail view adds "where is this used?" so deletion is an informed act."""

    usages = serializers.SerializerMethodField()

    class Meta(MediaAssetSerializer.Meta):
        fields = MediaAssetSerializer.Meta.fields + ["usages"]

    def get_usages(self, obj) -> list:
        return MediaUsageSerializer(usages(obj), many=True).data

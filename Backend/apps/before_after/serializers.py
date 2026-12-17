from __future__ import annotations

from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from common.enums import ContentStatus
from common.serializers import AdminModelSerializer, LocalizedField

from .models import BeforeAfter


class PublicBeforeAfterSerializer(serializers.ModelSerializer):
    title = LocalizedField()
    description = LocalizedField()
    before_image = MediaRefSerializer(read_only=True)
    after_image = MediaRefSerializer(read_only=True)
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)

    class Meta:
        model = BeforeAfter
        fields = [
            "id", "title", "description", "category",
            "before_image", "after_image", "service_slug", "order",
        ]


class BeforeAfterAdminSerializer(AdminModelSerializer):
    before_image_detail = MediaRefSerializer(source="before_image", read_only=True)
    after_image_detail = MediaRefSerializer(source="after_image", read_only=True)
    is_complete = serializers.BooleanField(read_only=True)

    class Meta:
        model = BeforeAfter
        fields = [
            "id",
            "title_uz", "title_ru",
            "description_uz", "description_ru",
            "category",
            "before_image", "before_image_detail",
            "after_image", "after_image_detail",
            "service", "project",
            "order", "status", "is_enabled", "is_complete", "published_at",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "before_image_detail", "after_image_detail", "is_complete",
            "published_at", "created_at", "updated_at",
        ]

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", ContentStatus.DRAFT))
        before = attrs.get("before_image", getattr(self.instance, "before_image", None))
        after = attrs.get("after_image", getattr(self.instance, "after_image", None))

        # Drafting a half-finished pair is fine — publishing one is not (§35).
        if status == ContentStatus.PUBLISHED:
            missing = {}
            if before is None:
                missing["before_image"] = ["`Oldin` rasmi majburiy."]
            if after is None:
                missing["after_image"] = ["`Keyin` rasmi majburiy."]
            if missing:
                raise serializers.ValidationError(missing)

        if before is not None and after is not None and before == after:
            raise serializers.ValidationError(
                {"after_image": ["`Oldin` va `keyin` bir xil rasm bo'lishi mumkin emas."]}
            )
        return attrs

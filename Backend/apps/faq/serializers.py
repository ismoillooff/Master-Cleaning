from __future__ import annotations

from rest_framework import serializers

from common.serializers import AdminModelSerializer, LocalizedField
from common.validators import sanitize_html

from .models import Faq


class PublicFaqSerializer(serializers.ModelSerializer):
    question = LocalizedField()
    answer = LocalizedField()
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)

    class Meta:
        model = Faq
        fields = ["id", "question", "answer", "category", "service_slug", "order"]


class FaqAdminSerializer(AdminModelSerializer):
    class Meta:
        model = Faq
        fields = [
            "id",
            "question_uz",
            "question_ru",
            "answer_uz",
            "answer_ru",
            "category",
            "service",
            "order",
            "status",
            "is_enabled",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "published_at", "created_at", "updated_at"]

    # Answers may contain light formatting, so they are sanitised rather than
    # escaped — a whitelist of <p>, <strong>, <ul>… and nothing else (§106).
    def validate_answer_uz(self, value: str) -> str:
        return sanitize_html(value)

    def validate_answer_ru(self, value: str) -> str:
        return sanitize_html(value)

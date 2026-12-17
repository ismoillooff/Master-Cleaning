from __future__ import annotations

from django_filters import rest_framework as filters

from common.views import BaseAdminViewSet, BasePublicViewSet

from .models import Faq
from .serializers import FaqAdminSerializer, PublicFaqSerializer


class PublicFaqFilter(filters.FilterSet):
    service = filters.CharFilter(field_name="service__slug")

    class Meta:
        model = Faq
        fields = ["category", "service"]


class PublicFaqViewSet(BasePublicViewSet):
    """GET /api/v1/public/faqs/ (§56)."""

    serializer_class = PublicFaqSerializer
    lookup_field = "pk"
    pagination_class = None
    filterset_class = PublicFaqFilter

    def get_queryset(self):
        return Faq.objects.live().select_related("service").order_by("order", "-created_at")


class FaqAdminViewSet(BaseAdminViewSet):
    queryset = Faq.objects.select_related("service").all()
    serializer_class = FaqAdminSerializer
    audit_entity = "faq"
    lookup_field = "pk"
    filterset_fields = ["category", "service", "status", "is_enabled"]
    search_fields = ["question_uz", "question_ru", "answer_uz", "answer_ru"]
    ordering_fields = ["order", "created_at"]

from __future__ import annotations

from django_filters import rest_framework as filters

from common.views import BaseAdminViewSet, BasePublicViewSet

from .models import BeforeAfter
from .serializers import BeforeAfterAdminSerializer, PublicBeforeAfterSerializer


class PublicBeforeAfterFilter(filters.FilterSet):
    service = filters.CharFilter(field_name="service__slug")

    class Meta:
        model = BeforeAfter
        fields = ["category", "service"]


class PublicBeforeAfterViewSet(BasePublicViewSet):
    """GET /api/v1/public/before-after/ (§55)."""

    serializer_class = PublicBeforeAfterSerializer
    lookup_field = "pk"
    filterset_class = PublicBeforeAfterFilter
    ordering_fields = ["order", "created_at"]

    def get_queryset(self):
        # Incomplete pairs are filtered out here as well as blocked at publish
        # time, because an image deleted after publication can leave a live row
        # with a null side.
        return (
            BeforeAfter.objects.live()
            .filter(before_image__isnull=False, after_image__isnull=False)
            .select_related("before_image", "after_image", "service")
        )


class BeforeAfterAdminViewSet(BaseAdminViewSet):
    queryset = BeforeAfter.objects.select_related(
        "before_image", "after_image", "service", "project"
    ).all()
    serializer_class = BeforeAfterAdminSerializer
    audit_entity = "before_after"
    lookup_field = "pk"
    filterset_fields = ["category", "status", "is_enabled", "service", "project"]
    search_fields = ["title_uz", "title_ru"]
    ordering_fields = ["order", "created_at"]

from __future__ import annotations

from django_filters import rest_framework as filters

from common.views import BaseAdminViewSet, BasePublicViewSet

from .models import Partner
from .serializers import PartnerAdminSerializer, PublicPartnerSerializer


class PublicPartnerViewSet(BasePublicViewSet):
    """
    GET /api/v1/public/partners/ (§53).

    Unpaginated: the marquee needs the whole strip in one render, and the strip
    is a dozen logos, not a table.
    """

    serializer_class = PublicPartnerSerializer
    lookup_field = "pk"
    pagination_class = None
    filterset_fields = ["row", "featured"]
    ordering = ["order", "-created_at"]

    def get_queryset(self):
        # `logo__isnull=False` is the public-ready rule from the model, applied
        # in the query so a logo-less row never reaches the serializer.
        return (
            Partner.objects.live()
            .filter(logo__isnull=False)
            .select_related("logo")
            .order_by("order", "-created_at")
        )


class PartnerAdminFilter(filters.FilterSet):
    missing_logo = filters.BooleanFilter(field_name="logo", lookup_expr="isnull")

    class Meta:
        model = Partner
        fields = ["status", "is_enabled", "featured", "row"]


class PartnerAdminViewSet(BaseAdminViewSet):
    queryset = Partner.objects.select_related("logo").all()
    serializer_class = PartnerAdminSerializer
    audit_entity = "partner"
    lookup_field = "pk"
    filterset_class = PartnerAdminFilter
    search_fields = ["name", "category_uz", "category_ru"]
    ordering_fields = ["order", "name", "created_at"]

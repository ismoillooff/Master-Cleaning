from __future__ import annotations

from django.db.models import Count, Prefetch, Q
from django_filters import rest_framework as filters
from rest_framework import viewsets

from common.permissions import ContentPermission
from common.views import AuditedMixin, BaseAdminViewSet, BasePublicViewSet, ReorderMixin

from .models import ObjectType, Service, ServiceBlock, ServiceImage
from .serializers import (
    ObjectTypeAdminSerializer,
    PublicObjectTypeSerializer,
    PublicServiceDetailSerializer,
    PublicServiceListSerializer,
    ServiceAdminSerializer,
    ServiceBlockSerializer,
    ServiceImageAdminSerializer,
    ServiceListAdminSerializer,
)


def _detail_prefetch(queryset):
    """
    Everything a service detail response touches, in a fixed number of queries.

    Without this the endpoint issues one query per inclusion, per gallery image
    and per object type — the classic N+1 that only shows up once there is real
    content (§81).
    """
    return queryset.select_related("main_image", "og_image").prefetch_related(
        "inclusions",
        "blocks",
        Prefetch("object_types", queryset=ObjectType.objects.live().select_related("image")),
        Prefetch(
            "gallery",
            queryset=ServiceImage.objects.select_related("media").order_by("order"),
        ),
    )


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC
# ─────────────────────────────────────────────────────────────────────────────


class PublicServiceFilter(filters.FilterSet):
    featured = filters.BooleanFilter()
    object_type = filters.UUIDFilter(field_name="object_types__id")

    class Meta:
        model = Service
        fields = ["featured", "object_type", "layout"]


class PublicServiceViewSet(BasePublicViewSet):
    """GET /api/v1/public/services/ and /{slug}/ — published services only (§51)."""

    queryset = Service.objects.live()
    serializer_class = PublicServiceDetailSerializer
    filterset_class = PublicServiceFilter
    search_fields = ["title_uz", "title_ru", "summary_uz", "summary_ru"]
    ordering_fields = ["order", "created_at"]

    def get_queryset(self):
        queryset = Service.objects.live()
        if self.action == "list":
            return queryset.select_related("main_image")
        return _detail_prefetch(queryset)

    def get_serializer_class(self):
        return (
            PublicServiceListSerializer
            if self.action == "list"
            else PublicServiceDetailSerializer
        )


class PublicObjectTypeViewSet(BasePublicViewSet):
    """The object-type vocabulary, for the enquiry form's dropdown (§23)."""

    queryset = ObjectType.objects.live().select_related("image")
    serializer_class = PublicObjectTypeSerializer
    lookup_field = "pk"
    pagination_class = None


# ─────────────────────────────────────────────────────────────────────────────
# ADMIN
# ─────────────────────────────────────────────────────────────────────────────


class ServiceAdminFilter(filters.FilterSet):
    has_image = filters.BooleanFilter(field_name="main_image", lookup_expr="isnull", exclude=True)
    untranslated = filters.BooleanFilter(method="filter_untranslated")

    class Meta:
        model = Service
        fields = ["status", "is_enabled", "featured", "layout"]

    def filter_untranslated(self, queryset, name, value):
        """
        "What still needs Russian?" — the completeness report an editor works
        from, rather than opening every service to check.
        """
        if not value:
            return queryset
        return queryset.filter(Q(title_ru="") | Q(summary_ru="") | Q(description_ru=""))


class ServiceAdminViewSet(BaseAdminViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceAdminSerializer
    list_serializer_class = ServiceListAdminSerializer
    audit_entity = "service"
    lookup_field = "pk"
    filterset_class = ServiceAdminFilter
    search_fields = ["title_uz", "title_ru", "slug", "code_key"]
    ordering_fields = ["order", "title_uz", "created_at", "updated_at"]

    def get_queryset(self):
        queryset = Service.objects.all()
        if self.action == "list":
            return queryset.select_related("main_image").annotate(
                inclusion_count=Count("inclusions", distinct=True)
            )
        return _detail_prefetch(queryset)


class ObjectTypeAdminViewSet(BaseAdminViewSet):
    queryset = ObjectType.objects.select_related("image").all()
    serializer_class = ObjectTypeAdminSerializer
    audit_entity = "object_type"
    lookup_field = "pk"
    filterset_fields = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru"]


class ServiceBlockAdminViewSet(AuditedMixin, ReorderMixin, viewsets.ModelViewSet):
    """
    Content blocks, on their own endpoint (§50).

    Separate from the service because the payload is schema-checked per block
    type: a validation error here points at the block that is wrong, instead of
    at index 4 of a nested array.

    A block has no draft state of its own — it belongs to a service that does —
    so every write here retires the public cache generation (§85).
    """

    queryset = ServiceBlock.objects.select_related("service").all()
    serializer_class = ServiceBlockSerializer
    permission_classes = [ContentPermission]
    throttle_scope = "admin"
    audit_entity = "service_block"
    filterset_fields = ["service", "block_type", "is_enabled"]
    ordering_fields = ["order"]
    ordering = ["order"]
    pagination_class = None


class ServiceImageAdminViewSet(AuditedMixin, ReorderMixin, viewsets.ModelViewSet):
    """Gallery membership: attach, reorder, detach (§25, §119)."""

    queryset = ServiceImage.objects.select_related("media", "service").all()
    serializer_class = ServiceImageAdminSerializer
    permission_classes = [ContentPermission]
    throttle_scope = "admin"
    audit_entity = "service_image"
    filterset_fields = ["service"]
    ordering_fields = ["order"]
    ordering = ["order"]
    pagination_class = None

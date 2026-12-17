from __future__ import annotations

from django.db.models import Prefetch
from django_filters import rest_framework as filters
from rest_framework import viewsets

from common.permissions import ContentPermission
from common.views import AuditedMixin, BaseAdminViewSet, BasePublicViewSet, ReorderMixin

from .models import Project, ProjectMedia
from .serializers import (
    ProjectAdminSerializer,
    ProjectListAdminSerializer,
    ProjectMediaAdminSerializer,
    PublicProjectDetailSerializer,
    PublicProjectListSerializer,
)

_GALLERY = Prefetch(
    "media", queryset=ProjectMedia.objects.select_related("media").order_by("order")
)


class PublicProjectFilter(filters.FilterSet):
    service = filters.CharFilter(field_name="service__slug")
    object_type = filters.UUIDFilter(field_name="object_type__id")

    class Meta:
        model = Project
        fields = ["featured", "service", "object_type"]


class PublicProjectViewSet(BasePublicViewSet):
    """GET /api/v1/public/projects/ and /{slug}/ (§52)."""

    serializer_class = PublicProjectDetailSerializer
    filterset_class = PublicProjectFilter
    search_fields = ["title_uz", "title_ru", "location_uz", "location_ru"]
    ordering_fields = ["order", "project_date", "created_at"]

    def get_queryset(self):
        # The cover falls back to the gallery, so even the list needs the
        # gallery prefetched — without it, `obj.cover` is a query per card.
        return (
            Project.objects.live()
            .select_related("main_image", "service", "object_type")
            .prefetch_related(_GALLERY)
        )

    def get_serializer_class(self):
        return (
            PublicProjectListSerializer
            if self.action == "list"
            else PublicProjectDetailSerializer
        )


class ProjectAdminFilter(filters.FilterSet):
    class Meta:
        model = Project
        fields = ["status", "is_enabled", "featured", "service", "object_type"]


class ProjectAdminViewSet(BaseAdminViewSet):
    queryset = Project.objects.all()
    serializer_class = ProjectAdminSerializer
    list_serializer_class = ProjectListAdminSerializer
    audit_entity = "project"
    lookup_field = "pk"
    filterset_class = ProjectAdminFilter
    search_fields = ["title_uz", "title_ru", "slug", "location_uz", "location_ru"]
    ordering_fields = ["order", "title_uz", "project_date", "created_at"]

    def get_queryset(self):
        queryset = Project.objects.select_related("main_image", "service", "object_type")
        if self.action == "list":
            return queryset
        return queryset.select_related("og_image").prefetch_related(_GALLERY)


class ProjectMediaAdminViewSet(AuditedMixin, ReorderMixin, viewsets.ModelViewSet):
    """Attach, order and mark the cover of a project's gallery (§25, §118)."""

    queryset = ProjectMedia.objects.select_related("media", "project").all()
    serializer_class = ProjectMediaAdminSerializer
    permission_classes = [ContentPermission]
    throttle_scope = "admin"
    audit_entity = "project_media"
    filterset_fields = ["project", "is_cover"]
    ordering_fields = ["order"]
    ordering = ["order"]
    pagination_class = None

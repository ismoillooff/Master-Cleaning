from __future__ import annotations

from django.db.models import Prefetch
from rest_framework import viewsets

from common.permissions import ContentPermission
from common.views import AuditedMixin, BaseAdminViewSet, BasePublicViewSet, ReorderMixin

from .models import Page, PageSection, ProcessStep, Stat
from .serializers import (
    PageAdminSerializer,
    PageSectionAdminSerializer,
    ProcessStepAdminSerializer,
    PublicPageSerializer,
    PublicProcessStepSerializer,
    PublicStatSerializer,
    StatAdminSerializer,
)

_SECTIONS = Prefetch(
    "sections", queryset=PageSection.objects.filter(is_enabled=True).order_by("order")
)


class PublicPageViewSet(BasePublicViewSet):
    """GET /api/v1/public/pages/{slug}/ — a page and its enabled sections."""

    serializer_class = PublicPageSerializer
    pagination_class = None

    def get_queryset(self):
        return Page.objects.live().select_related("og_image").prefetch_related(_SECTIONS)


class PublicStatViewSet(BasePublicViewSet):
    serializer_class = PublicStatSerializer
    lookup_field = "pk"
    pagination_class = None

    def get_queryset(self):
        return Stat.objects.live()


class PublicProcessStepViewSet(BasePublicViewSet):
    serializer_class = PublicProcessStepSerializer
    lookup_field = "pk"
    pagination_class = None

    def get_queryset(self):
        return ProcessStep.objects.live()


class PageAdminViewSet(BaseAdminViewSet):
    queryset = Page.objects.all()
    serializer_class = PageAdminSerializer
    audit_entity = "page"
    lookup_field = "pk"
    filterset_fields = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru", "slug", "code_key"]
    ordering_fields = ["order", "slug", "created_at"]

    def get_queryset(self):
        queryset = Page.objects.all()
        if self.action == "list":
            return queryset
        return queryset.prefetch_related("sections")


class PageSectionAdminViewSet(AuditedMixin, ReorderMixin, viewsets.ModelViewSet):
    """
    Sections on their own endpoint (§50, §119).

    Reordering a page is a POST to /reorder/ with the whole list, applied in
    one transaction — not twelve PATCHes that can half-fail.
    """

    queryset = PageSection.objects.select_related("page").all()
    serializer_class = PageSectionAdminSerializer
    permission_classes = [ContentPermission]
    throttle_scope = "admin"
    audit_entity = "page_section"
    filterset_fields = ["page", "section_type", "is_enabled"]
    ordering_fields = ["order"]
    ordering = ["order"]
    pagination_class = None


class StatAdminViewSet(BaseAdminViewSet):
    queryset = Stat.objects.all()
    serializer_class = StatAdminSerializer
    audit_entity = "stat"
    lookup_field = "pk"
    filterset_fields = ["status", "is_enabled"]
    search_fields = ["value_uz", "label_uz", "label_ru"]


class ProcessStepAdminViewSet(BaseAdminViewSet):
    queryset = ProcessStep.objects.all()
    serializer_class = ProcessStepAdminSerializer
    audit_entity = "process_step"
    lookup_field = "pk"
    filterset_fields = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru", "number"]

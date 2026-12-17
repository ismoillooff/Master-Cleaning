from __future__ import annotations

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import viewsets
from rest_framework.exceptions import NotFound

from common.pagination import AdminPagination
from common.permissions import ContentPermission
from common.views import LANG_PARAMETER, AuditedMixin, PublicSingletonView

from .models import SeoEntry
from .serializers import PublicSeoSerializer, SeoEntryAdminSerializer


class SeoEntryAdminViewSet(AuditedMixin, viewsets.ModelViewSet):
    """SEO records for routes without an entity of their own."""

    queryset = SeoEntry.objects.all()
    serializer_class = SeoEntryAdminSerializer
    permission_classes = [ContentPermission]
    pagination_class = AdminPagination
    throttle_scope = "admin"
    audit_entity = "seo"
    search_fields = ["path", "seo_title_uz", "seo_title_ru"]
    ordering_fields = ["path", "updated_at"]
    ordering = ["path"]

    def perform_destroy(self, instance):
        # SeoEntry has no soft delete: it is metadata about a route, and a
        # deleted record simply means "use the defaults again".
        instance.delete()


@extend_schema(
    parameters=[
        LANG_PARAMETER,
        OpenApiParameter(
            name="path",
            description="Locale prefiksisiz yo'l, masalan `/` yoki `/xizmatlar`.",
            required=True,
            type=str,
        ),
    ],
    responses={200: PublicSeoSerializer},
    description="Bitta sahifa uchun SEO ma'lumotlari.",
)
class PublicSeoView(PublicSingletonView):
    """GET /api/v1/public/seo/?path=/xizmatlar"""

    def get(self, request):
        path = request.query_params.get("path", "/").strip() or "/"

        def produce():
            entry = SeoEntry.objects.filter(path=path).first()
            if entry is None:
                raise NotFound("Bu yo'l uchun SEO yozuvi yo'q.")
            return PublicSeoSerializer(entry, context=self.serializer_context()).data

        return self._cached(request, produce)

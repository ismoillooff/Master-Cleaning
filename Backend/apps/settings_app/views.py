from __future__ import annotations

from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit import services as audit
from apps.core.services import publishing
from common.enums import AuditAction
from common.permissions import SiteSettingsPermission
from common.views import LANG_PARAMETER, PublicSingletonView

from .models import SiteSettings
from .serializers import PublicSiteSettingsSerializer, SiteSettingsAdminSerializer


@extend_schema(
    parameters=[LANG_PARAMETER],
    responses={200: PublicSiteSettingsSerializer},
    description="Saytning ochiq sozlamalari: kontaktlar, ijtimoiy tarmoqlar, hero, footer.",
)
class PublicSiteSettingsView(PublicSingletonView):
    """GET /api/v1/public/site-settings/"""

    def get(self, request):
        def produce():
            settings_row = (
                SiteSettings.objects.select_related(
                    "logo", "favicon", "default_og_image", "hero_poster"
                )
                .filter(singleton=1)
                .first()
            ) or SiteSettings.load()
            return PublicSiteSettingsSerializer(
                settings_row, context=self.serializer_context()
            ).data

        return self._cached(request, produce)


class SiteSettingsAdminView(APIView):
    """
    GET / PATCH the one settings row (§101).

    Not a ViewSet: there is exactly one object, so a list endpoint and an id in
    the URL would both be fiction.
    """

    permission_classes = [IsAuthenticated, SiteSettingsPermission]
    throttle_scope = "admin"
    serializer_class = SiteSettingsAdminSerializer

    @extend_schema(responses={200: SiteSettingsAdminSerializer})
    def get(self, request):
        return Response(
            SiteSettingsAdminSerializer(SiteSettings.load(), context={"request": request}).data
        )

    @extend_schema(request=SiteSettingsAdminSerializer, responses={200: SiteSettingsAdminSerializer})
    def patch(self, request):
        instance = SiteSettings.load()
        serializer = SiteSettingsAdminSerializer(
            instance, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_by=request.user)

        audit.record(
            user=request.user,
            action=AuditAction.UPDATE,
            entity_type="site_settings",
            entity_id=instance.pk,
            summary=", ".join(sorted(serializer.validated_data.keys()))[:200],
            request=request,
        )
        # Settings appear on every page, so any change retires the whole
        # public cache generation.
        publishing.content_changed("site_settings")

        return Response(serializer.data)

    @extend_schema(request=SiteSettingsAdminSerializer, responses={200: SiteSettingsAdminSerializer})
    def put(self, request):
        return self.patch(request)

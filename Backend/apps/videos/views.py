from __future__ import annotations

from django_filters import rest_framework as filters
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from common.views import BaseAdminViewSet, BasePublicViewSet

from .models import VideoMedia
from .parsers import UNSUPPORTED_MESSAGE, detect
from .serializers import PublicVideoSerializer, VideoAdminSerializer, VideoDetectSerializer


class PublicVideoFilter(filters.FilterSet):
    service = filters.CharFilter(field_name="service__slug")

    class Meta:
        model = VideoMedia
        fields = ["platform", "featured", "service"]


class PublicVideoViewSet(BasePublicViewSet):
    """GET /api/v1/public/videos/ (§54)."""

    serializer_class = PublicVideoSerializer
    lookup_field = "pk"
    filterset_class = PublicVideoFilter
    ordering_fields = ["order", "created_at"]

    def get_queryset(self):
        return VideoMedia.objects.live().select_related("poster", "service")


class VideoAdminFilter(filters.FilterSet):
    class Meta:
        model = VideoMedia
        fields = ["platform", "status", "is_enabled", "featured", "service", "project"]


class VideoAdminViewSet(BaseAdminViewSet):
    queryset = VideoMedia.objects.select_related("poster", "service", "project").all()
    serializer_class = VideoAdminSerializer
    audit_entity = "video"
    lookup_field = "pk"
    filterset_class = VideoAdminFilter
    search_fields = ["title_uz", "title_ru", "external_id"]
    ordering_fields = ["order", "created_at", "title_uz"]

    @extend_schema(
        request=VideoDetectSerializer,
        responses={200: None},
        description=(
            "URL ni tekshiradi va platformani aniqlaydi. Hech narsa saqlanmaydi — "
            "admin panel editorga darhol javob berishi uchun."
        ),
    )
    @action(detail=False, methods=["post"])
    def detect(self, request, *args, **kwargs):
        """
        Paste-time feedback (§22 of the CMS brief, §32 here).

        The editor learns immediately that a link is a Shorts URL for a video
        already in the library, instead of finding out when they press save.
        """
        serializer = VideoDetectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        detected = detect(serializer.validated_data["url"])
        if detected is None:
            raise ValidationError({"url": [UNSUPPORTED_MESSAGE]})

        existing = VideoMedia.all_objects.filter(
            platform=detected.platform, external_id=detected.external_id
        ).first()

        return Response(
            {
                "platform": detected.platform,
                "external_id": detected.external_id,
                "canonical_url": detected.canonical_url,
                "embed_url": detected.embed_url,
                "thumbnail_url": detected.thumbnail_url,
                "label": detected.label,
                "poster_required": detected.thumbnail_url is None,
                "already_exists": existing is not None,
                "existing_id": str(existing.pk) if existing else None,
            }
        )

from __future__ import annotations

from django_filters import rest_framework as filters
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.audit import services as audit
from apps.core.services import publishing
from common.enums import AuditAction
from common.pagination import LargeAdminPagination
from common.permissions import MediaPermission
from common.views import AuditedMixin

from .models import MediaAsset
from .serializers import (
    MediaAssetDetailSerializer,
    MediaAssetSerializer,
    MediaUploadSerializer,
    MediaUsageSerializer,
)
from .services import create_asset, usages


class MediaAssetFilter(filters.FilterSet):
    unused = filters.BooleanFilter(method="filter_unused", label="Faqat ishlatilmaganlar")

    class Meta:
        model = MediaAsset
        fields = ["media_type", "mime_type"]

    def filter_unused(self, queryset, name, value):
        if not value:
            return queryset
        # Orphan cleanup, driven by the relation graph rather than a hardcoded
        # list of reverse names (§139). Relations declared with related_name="+"
        # have no accessor and cannot be traversed, so they are skipped.
        for relation in MediaAsset._meta.related_objects:
            accessor = relation.get_accessor_name()
            if accessor:
                queryset = queryset.filter(**{f"{accessor}__isnull": True})
        return queryset


class MediaAssetViewSet(AuditedMixin, viewsets.ModelViewSet):
    """
    The media library (§27, §102, §118).

    Not a `BaseAdminViewSet`: an image has no draft/published lifecycle, so
    inheriting publish actions would put four endpoints on it that can only
    ever 400.
    """

    queryset = MediaAsset.objects.select_related("uploaded_by").all()
    serializer_class = MediaAssetSerializer
    permission_classes = [MediaPermission]
    pagination_class = LargeAdminPagination
    # JSON *and* multipart, both listed here rather than swapped per action.
    #
    # This used to be a `get_parsers()` override that added JSONParser when
    # `self.action` was "update"/"partial_update" — and it never fired: DRF
    # calls `get_parsers()` from `initialize_request`, which runs BEFORE
    # `self.action` is assigned, so the attribute was always None and every
    # JSON PATCH of alt text came back 415. Listing both lets DRF choose by
    # Content-Type, which is what it does well; an upload without a file still
    # fails on the serializer's required `file`, as it should.
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_scope = "admin"
    audit_entity = "media"
    filterset_class = MediaAssetFilter
    search_fields = ["title", "original_filename", "alt_uz", "alt_ru"]
    ordering_fields = ["created_at", "file_size", "title"]
    ordering = ["-created_at"]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return MediaAssetDetailSerializer
        if self.action == "create":
            return MediaUploadSerializer
        return MediaAssetSerializer

    @extend_schema(
        request=MediaUploadSerializer,
        responses={201: MediaAssetSerializer},
        description="Fayl yuklash. Bir xil fayl qayta yuklansa, mavjud yozuv qaytariladi.",
    )
    def create(self, request, *args, **kwargs):
        serializer = MediaUploadSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        payload = dict(serializer.validated_data)
        uploaded = payload.pop("file")
        media_type = payload.pop("media_type", None)

        asset, created = create_asset(
            uploaded,
            mime_type=serializer.context["detected_mime"],
            user=request.user,
            media_type=media_type,
            **payload,
        )

        if created:
            audit.record(
                user=request.user,
                action=AuditAction.CREATE,
                entity_type="media",
                entity_id=asset.pk,
                summary=asset.original_filename,
                request=request,
            )

        body = MediaAssetSerializer(asset, context={"request": request}).data
        return Response(
            body, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

    def destroy(self, request, *args, **kwargs):
        """
        Refuse to break a live page (§102).

        An asset that a service, a partner or a video poster still points at is
        not deleted; the response lists exactly what is using it so the editor
        can decide. Detaching first is one extra step and it is the difference
        between a tidy library and a website with broken images.
        """
        asset = self.get_object()
        in_use = usages(asset)
        if in_use:
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "media_in_use",
                        "message": "Bu fayl ishlatilmoqda. Avval bog'lanishlarni uzing.",
                        "usages": MediaUsageSerializer(in_use, many=True).data,
                    },
                },
                status=status.HTTP_409_CONFLICT,
            )

        publishing.soft_delete(asset, user=request.user, request=request, entity="media")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses={200: MediaUsageSerializer(many=True)})
    @action(detail=True, methods=["get"], url_path="usages", url_name="usages")
    def usage_list(self, request, *args, **kwargs):
        """Where this file appears — used by the admin before offering delete."""
        return Response(MediaUsageSerializer(usages(self.get_object()), many=True).data)

    @extend_schema(request=None, responses={200: MediaAssetSerializer})
    @action(detail=True, methods=["post"])
    def restore(self, request, *args, **kwargs):
        asset = MediaAsset.all_objects.filter(pk=kwargs["pk"]).first()
        if asset is None:
            from rest_framework.exceptions import NotFound

            raise NotFound()
        self.check_object_permissions(request, asset)
        publishing.restore(asset, user=request.user, request=request, entity="media")
        return Response(MediaAssetSerializer(asset, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def trash(self, request, *args, **kwargs):
        queryset = self.filter_queryset(MediaAsset.all_objects.dead())
        page = self.paginate_queryset(queryset)
        serializer = MediaAssetSerializer(
            page if page is not None else queryset, many=True, context={"request": request}
        )
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

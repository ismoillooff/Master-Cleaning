"""
The two view bases every endpoint is built from.

`BaseAdminViewSet` carries the behaviour that must not be re-implemented per
resource — attribution, audit, publishing, soft delete, reordering — because
each re-implementation is a chance to forget one of them.

`BasePublicViewSet` carries the single rule the public API has: only live
content, in one language, cached.
"""

from __future__ import annotations

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit import services as audit
from apps.core.services import publishing
from common.cache import cached_public, public_key
from common.enums import AuditAction, ContentStatus
from common.pagination import PublicPagination
from common.permissions import ContentPermission, can_publish
from common.serializers import BulkStatusSerializer, ReorderSerializer
from common.utils import resolve_locale

# ─────────────────────────────────────────────────────────────────────────────
# ADMIN
# ─────────────────────────────────────────────────────────────────────────────


class AuditedMixin:
    """Attribution and audit for every write, without touching a serializer."""

    audit_entity: str | None = None

    @property
    def entity_name(self) -> str:
        return self.audit_entity or self.get_queryset().model._meta.model_name

    def _attribution(self, *, creating: bool) -> dict:
        model = self.get_queryset().model
        names = {field.name for field in model._meta.get_fields()}
        user = self.request.user
        data: dict = {}
        if "updated_by" in names:
            data["updated_by"] = user
        if creating and "created_by" in names:
            data["created_by"] = user
        return data

    def perform_create(self, serializer):
        obj = serializer.save(**self._attribution(creating=True))
        audit.record(
            user=self.request.user,
            action=AuditAction.CREATE,
            entity_type=self.entity_name,
            entity_id=obj.pk,
            summary=publishing.label_for(obj),
            request=self.request,
        )
        if publishing.affects_public(obj):
            publishing.content_changed(self.entity_name)
        return obj

    def perform_update(self, serializer):
        was_live = getattr(serializer.instance, "is_live", False)
        obj = serializer.save(**self._attribution(creating=False))
        audit.record(
            user=self.request.user,
            action=AuditAction.UPDATE,
            entity_type=self.entity_name,
            entity_id=obj.pk,
            summary=publishing.label_for(obj),
            request=self.request,
        )
        # `was_live` matters as well as the new state: unpublishing changes the
        # public site just as much as publishing does.
        if publishing.affects_public(obj, was_live=was_live):
            publishing.content_changed(self.entity_name)
        return obj

    def perform_destroy(self, instance):
        publishing.soft_delete(
            instance, user=self.request.user, request=self.request, entity=self.entity_name
        )


class PublishActionsMixin:
    """publish / unpublish / archive / restore, plus the trash listing (§16)."""

    def get_object(self):
        # `restore` is the one action that must reach a soft-deleted row, so it
        # is the one action allowed to look outside the default manager.
        if getattr(self, "action", None) == "restore":
            queryset = self.get_queryset().model.all_objects.all()
            obj = queryset.filter(pk=self.kwargs[self.lookup_field or "pk"]).first()
            if obj is None:
                from rest_framework.exceptions import NotFound

                raise NotFound()
            self.check_object_permissions(self.request, obj)
            return obj
        return super().get_object()

    def _set_status(self, request, new_status: str):
        obj = self.get_object()
        if new_status == ContentStatus.PUBLISHED:
            self._assert_publishable(obj)
        publishing.set_status(
            obj, new_status, user=request.user, request=request, entity=self.entity_name
        )
        serializer = self.get_serializer(obj)
        return Response(serializer.data)

    def _assert_publishable(self, obj):
        """
        Run the serializer's own publish gate before going live.

        Several serializers refuse to SAVE a row as published when it is not
        fit to be seen — a partner with no logo leaves a hole in the marquee,
        a before/after pair missing a side shows one photo of a corridor. That
        check lives in `validate()`, which `set_status` never reaches, so
        without this the one-click "Nashr qilish" button published exactly
        what the edit form refuses to.

        Sending only `status` and letting each `validate()` fall back to the
        stored instance means the rule stays written once, next to the fields
        it is about, instead of being restated here per model.
        """
        # Explicitly the write serializer, never `get_serializer_class()`:
        # that one branches on `self.action`, which is "publish" here, and a
        # lean list serializer has no `validate()` to run.
        serializer_class = (
            getattr(self, "write_serializer_class", None) or self.serializer_class
        )
        serializer = serializer_class(
            obj,
            data={"status": ContentStatus.PUBLISHED},
            partial=True,
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)

    @extend_schema(request=None, responses={200: None}, description="Kontentni nashr qilish.")
    @action(detail=True, methods=["post"])
    def publish(self, request, *args, **kwargs):
        return self._set_status(request, ContentStatus.PUBLISHED)

    @extend_schema(request=None, responses={200: None}, description="Nashrdan olish (qoralamaga).")
    @action(detail=True, methods=["post"])
    def unpublish(self, request, *args, **kwargs):
        return self._set_status(request, ContentStatus.DRAFT)

    @extend_schema(request=None, responses={200: None}, description="Arxivlash.")
    @action(detail=True, methods=["post"])
    def archive(self, request, *args, **kwargs):
        return self._set_status(request, ContentStatus.ARCHIVED)

    @extend_schema(request=None, responses={200: None}, description="O'chirilgan yozuvni tiklash.")
    @action(detail=True, methods=["post"])
    def restore(self, request, *args, **kwargs):
        obj = self.get_object()
        publishing.restore(obj, user=request.user, request=request, entity=self.entity_name)
        return Response(self.get_serializer(obj).data)

    @extend_schema(description="Soft-delete qilingan yozuvlar (savat).")
    @action(detail=False, methods=["get"])
    def trash(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset().model.all_objects.dead())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

    @extend_schema(
        request=BulkStatusSerializer,
        responses={200: None},
        description="Bir nechta yozuv holatini birdaniga o'zgartirish (§120).",
    )
    @action(detail=False, methods=["post"], url_path="bulk-status")
    def bulk_status(self, request, *args, **kwargs):
        serializer = BulkStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rows = self.get_queryset().filter(pk__in=serializer.validated_data["ids"])
        new_status = serializer.validated_data["status"]

        updated, skipped = 0, []
        for row in rows:
            # A batch is skipped per row rather than rejected whole: selecting
            # twelve pairs and being told "one of these is incomplete, nothing
            # was published" is worse than publishing eleven and naming the
            # twelfth.
            if new_status == ContentStatus.PUBLISHED:
                try:
                    self._assert_publishable(row)
                except ValidationError:
                    skipped.append(str(row.pk))
                    continue
            publishing.set_status(
                row, new_status, user=request.user, request=request, entity=self.entity_name
            )
            updated += 1
        return Response({"success": True, "updated": updated, "skipped": skipped})


class ReorderMixin:
    """POST …/reorder/ with `{"items": [{"id": "…", "order": 1}, …]}` (§119)."""

    @extend_schema(
        request=ReorderSerializer,
        responses={200: None},
        description="Tartibni bitta tranzaksiyada saqlash.",
    )
    @action(detail=False, methods=["post"])
    def reorder(self, request, *args, **kwargs):
        serializer = ReorderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = publishing.reorder(
            self.get_queryset(),
            serializer.validated_data["items"],
            user=request.user,
            request=request,
            entity=self.entity_name,
        )
        return Response({"success": True, "updated": updated})


class BaseAdminViewSet(AuditedMixin, PublishActionsMixin, ReorderMixin, viewsets.ModelViewSet):
    """
    CRUD + publishing for one content type.

    Subclasses normally set only `queryset`, `serializer_class`,
    `list_serializer_class`, the filter/search/ordering fields and — if the
    default rank matrix does not fit — `permission_classes`.
    """

    permission_classes = [ContentPermission]
    throttle_scope = "admin"

    #: Optional lighter serializer for list responses (§110, §111).
    list_serializer_class = None
    #: Optional serializer used for create/update when writes differ from reads.
    write_serializer_class = None

    search_fields: list[str] = []
    ordering_fields = ["order", "created_at", "updated_at"]
    ordering = ["order", "-created_at"]

    def get_serializer_class(self):
        if self.action == "list" and self.list_serializer_class:
            return self.list_serializer_class
        if self.action in ("create", "update", "partial_update") and self.write_serializer_class:
            return self.write_serializer_class
        return super().get_serializer_class()

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["can_publish"] = can_publish(self.request.user)
        return context


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC
# ─────────────────────────────────────────────────────────────────────────────

LANG_PARAMETER = OpenApiParameter(
    name="lang",
    description="Javob tili: `uz` yoki `ru`. Berilmasa Accept-Language, so'ng `uz`.",
    required=False,
    type=str,
    enum=["uz", "ru"],
)


class PublicCacheHelpers:
    """
    Key construction and read-through for public GETs (§84).

    The key carries the cache generation, so publishing anything makes every
    previously cached response unreachable at once (§85). Host is part of the
    key because responses contain absolute media URLs.
    """

    cache_response = True

    def _cache_key(self, request) -> str:
        query = sorted(request.query_params.items())
        return public_key(
            self.__class__.__name__,
            getattr(self, "action", ""),
            request.get_host(),
            request.path,
            self.kwargs.get(self.lookup_field or "pk", ""),
            resolve_locale(request),
            query,
        )

    def _cached(self, request, producer):
        if not self.cache_response:
            return Response(producer())
        return Response(cached_public(self._cache_key(request), producer))


class PublicCacheMixin(PublicCacheHelpers):
    """Adds the caching to a ViewSet that already has list/retrieve."""

    def list(self, request, *args, **kwargs):
        return self._cached(request, lambda: super(PublicCacheMixin, self).list(request, *args, **kwargs).data)

    def retrieve(self, request, *args, **kwargs):
        return self._cached(
            request, lambda: super(PublicCacheMixin, self).retrieve(request, *args, **kwargs).data
        )


@extend_schema(parameters=[LANG_PARAMETER])
class BasePublicViewSet(PublicCacheMixin, viewsets.ReadOnlyModelViewSet):
    """
    Read-only, unauthenticated, published content only.

    `authentication_classes = []` is intentional: a public endpoint that
    inspected a session cookie could be talked into varying its response by
    who is logged in, and a cached response would then be served to the wrong
    audience.
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_scope = "public"
    pagination_class = PublicPagination
    lookup_field = "slug"
    ordering = ["order", "-created_at"]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["locale"] = resolve_locale(self.request)
        return context


@extend_schema(parameters=[LANG_PARAMETER])
class PublicSingletonView(PublicCacheHelpers, APIView):
    """
    Base for public endpoints that return one object rather than a list —
    site settings, the SEO record for a path, the navigation tree.
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_scope = "public"
    lookup_field = "pk"

    def serializer_context(self) -> dict:
        return {"request": self.request, "locale": resolve_locale(self.request)}

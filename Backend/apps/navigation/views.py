from __future__ import annotations

from django.db.models import Prefetch
from drf_spectacular.utils import OpenApiParameter, extend_schema

from common.permissions import NavigationPermission
from common.views import LANG_PARAMETER, BaseAdminViewSet, PublicSingletonView

from .models import NavigationItem
from .serializers import NavigationItemAdminSerializer, PublicNavigationItemSerializer


class NavigationAdminViewSet(BaseAdminViewSet):
    queryset = NavigationItem.objects.select_related("parent").all()
    serializer_class = NavigationItemAdminSerializer
    permission_classes = [NavigationPermission]
    audit_entity = "navigation"
    filterset_fields = ["area", "status", "is_enabled", "parent"]
    search_fields = ["label_uz", "label_ru", "url"]
    ordering_fields = ["order", "area", "created_at"]
    ordering = ["area", "order"]


@extend_schema(
    parameters=[
        LANG_PARAMETER,
        OpenApiParameter(
            name="area",
            description="`header` yoki `footer`. Berilmasa ikkalasi ham qaytariladi.",
            required=False,
            type=str,
            enum=["header", "footer"],
        ),
    ],
    responses={200: PublicNavigationItemSerializer(many=True)},
    description="Nashr qilingan menyu daraxti.",
)
class PublicNavigationView(PublicSingletonView):
    """GET /api/v1/public/navigation/?area=header"""

    def get(self, request):
        area = request.query_params.get("area")

        def produce():
            live_children = Prefetch(
                "children",
                queryset=NavigationItem.objects.live().order_by("order"),
            )
            queryset = (
                NavigationItem.objects.live()
                .filter(parent__isnull=True)
                .prefetch_related(live_children)
                .order_by("area", "order")
            )
            if area:
                queryset = queryset.filter(area=area)

            serializer = PublicNavigationItemSerializer(
                queryset, many=True, context=self.serializer_context()
            )
            if area:
                return serializer.data

            # No area filter: group by menu so the frontend gets header and
            # footer in one request instead of two.
            grouped: dict[str, list] = {"header": [], "footer": []}
            # strict=True: the serializer walked this exact queryset, so a
            # length mismatch would mean the rows and their payloads no longer
            # line up — worth an exception rather than a silently short menu.
            for row, payload in zip(queryset, serializer.data, strict=True):
                grouped.setdefault(row.area, []).append(payload)
            return grouped

        return self._cached(request, produce)

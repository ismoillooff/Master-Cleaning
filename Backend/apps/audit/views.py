from __future__ import annotations

from django_filters import rest_framework as filters
from rest_framework import viewsets

from common.pagination import AdminPagination
from common.permissions import AuditLogPermission

from .models import AuditLog
from .serializers import AuditLogSerializer


class AuditLogFilter(filters.FilterSet):
    created_after = filters.DateFilter(field_name="created_at", lookup_expr="date__gte")
    created_before = filters.DateFilter(field_name="created_at", lookup_expr="date__lte")

    class Meta:
        model = AuditLog
        fields = ["action", "entity_type", "user"]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only by construction (§47).

    `ReadOnlyModelViewSet` plus `AuditLogPermission`, which refuses every unsafe
    method regardless of role. An audit log an administrator can edit is not an
    audit log.
    """

    queryset = AuditLog.objects.select_related("user").all()
    serializer_class = AuditLogSerializer
    permission_classes = [AuditLogPermission]
    pagination_class = AdminPagination
    throttle_scope = "admin"
    filterset_class = AuditLogFilter
    search_fields = ["summary", "entity_type", "actor_label"]
    ordering_fields = ["created_at", "action"]
    ordering = ["-created_at"]

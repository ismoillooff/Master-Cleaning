from __future__ import annotations

import csv

from django.http import StreamingHttpResponse
from django.utils import timezone
from django_filters import rest_framework as filters
from drf_spectacular.utils import extend_schema
from rest_framework import status as http_status
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit import services as audit
from apps.core.services import publishing
from common.enums import AuditAction
from common.pagination import AdminPagination
from common.permissions import LeadPermission
from common.utils import client_ip

from .models import Lead
from .serializers import (
    LeadDetailSerializer,
    LeadListSerializer,
    LeadSubmitResponseSerializer,
    LeadSubmitSerializer,
)
from .services import create_lead, find_recent_duplicate

THANK_YOU = "So'rovingiz qabul qilindi. Tez orada bog'lanamiz."


class PublicLeadCreateView(APIView):
    """
    POST /api/v1/public/leads/ — the only public write endpoint on this API
    (§41, §126).

    Every "Ariza qoldirish" button on the site lands here.
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_scope = "lead"

    @extend_schema(
        request=LeadSubmitSerializer,
        responses={201: LeadSubmitResponseSerializer},
        description="Yangi so'rov yuborish. Rate limit: sozlamadagi `THROTTLE_LEAD`.",
    )
    def post(self, request):
        serializer = LeadSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Honeypot. Answered with success on purpose: telling a bot it was
        # detected teaches whoever wrote it to stop filling the field (§42).
        if serializer.validated_data.get("company", "").strip():
            return Response(
                {"success": True, "id": None, "message": THANK_YOU},
                status=http_status.HTTP_201_CREATED,
            )

        fields = serializer.to_lead_fields()

        # A double-submitted form returns the first lead's id rather than
        # creating a second row — and rather than showing the customer an
        # error for pressing a button twice (§44).
        duplicate = find_recent_duplicate(
            phone=fields["phone"],
            service_id=fields["service"].pk if fields["service"] else None,
            ip=client_ip(request),
        )
        if duplicate is not None:
            return Response(
                {"success": True, "id": duplicate.pk, "message": THANK_YOU},
                status=http_status.HTTP_200_OK,
            )

        lead = create_lead(request=request, **fields)
        return Response(
            {"success": True, "id": lead.pk, "message": THANK_YOU},
            status=http_status.HTTP_201_CREATED,
        )


class LeadFilter(filters.FilterSet):
    created_after = filters.DateFilter(field_name="created_at", lookup_expr="date__gte")
    created_before = filters.DateFilter(field_name="created_at", lookup_expr="date__lte")
    has_message = filters.BooleanFilter(method="filter_has_message")

    class Meta:
        model = Lead
        fields = ["status", "service", "object_type", "locale", "delivered"]

    def filter_has_message(self, queryset, name, value):
        return queryset.exclude(message="") if value else queryset


class LeadAdminViewSet(viewsets.ModelViewSet):
    """
    Lead management (§45, §127).

    No create: leads come from the public form, and an admin-created lead would
    be indistinguishable from a real enquiry in every report.
    """

    queryset = Lead.objects.select_related("service", "object_type").all()
    permission_classes = [LeadPermission]
    pagination_class = AdminPagination
    throttle_scope = "admin"
    filterset_class = LeadFilter
    search_fields = ["name", "phone", "phone_raw"]
    ordering_fields = ["created_at", "status", "name"]
    ordering = ["-created_at"]
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_serializer_class(self):
        return LeadListSerializer if self.action == "list" else LeadDetailSerializer

    def perform_update(self, serializer):
        previous = serializer.instance.status
        lead = serializer.save()
        changes = []
        if lead.status != previous:
            changes.append(f"holat: {previous} → {lead.status}")
        if "internal_notes" in serializer.validated_data:
            changes.append("izoh yangilandi")
        audit.record(
            user=self.request.user,
            action=AuditAction.UPDATE,
            entity_type="lead",
            entity_id=lead.pk,
            # The note text itself is not logged — it is internal commentary
            # about a customer (§47, §98).
            summary=f"{lead.name}: {', '.join(changes) or 'tahrirlandi'}",
            request=self.request,
        )

    def perform_destroy(self, instance):
        publishing.soft_delete(instance, user=self.request.user, request=self.request, entity="lead")

    @extend_schema(
        responses={200: {"type": "string", "format": "binary"}},
        description="Filtrlangan leadlarni CSV sifatida yuklab olish (§91).",
    )
    @action(detail=False, methods=["get"], throttle_scope="export")
    def export(self, request, *args, **kwargs):
        """
        CSV export, streamed.

        Streamed rather than built in memory because the whole point of an
        export is that it is the big one. The action is audited, because
        exporting every customer's phone number is exactly the event a business
        wants a record of (§47, §91).
        """
        queryset = self.filter_queryset(self.get_queryset())

        audit.record(
            user=request.user,
            action=AuditAction.EXPORT,
            entity_type="lead",
            summary=f"{queryset.count()} ta lead CSV",
            request=request,
        )

        columns = [
            "created_at", "name", "phone", "service", "object_type", "area",
            "message", "status", "locale", "source_page", "source_section",
            "utm_source", "utm_medium", "utm_campaign", "delivered",
        ]

        class Echo:
            def write(self, value):
                return value

        writer = csv.writer(Echo())

        def rows():
            yield writer.writerow(columns)
            for lead in queryset.iterator(chunk_size=500):
                yield writer.writerow(
                    [
                        lead.created_at.isoformat(),
                        lead.name,
                        lead.phone,
                        lead.service_label,
                        lead.object_type_snapshot,
                        lead.area,
                        lead.message.replace("\n", " ").strip(),
                        lead.get_status_display(),
                        lead.locale,
                        lead.source_page,
                        lead.source_section,
                        lead.utm_source,
                        lead.utm_medium,
                        lead.utm_campaign,
                        "ha" if lead.delivered else "yo'q",
                    ]
                )

        stamp = timezone.now().strftime("%Y-%m-%d")
        response = StreamingHttpResponse(rows(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="leads-{stamp}.csv"'
        # Excel on Windows needs the BOM to read UTF-8 CSV as UTF-8; without it
        # every Uzbek name arrives mojibaked.
        response.streaming_content = _with_bom(response.streaming_content)
        return response


def _with_bom(stream):
    yield "﻿"
    yield from stream

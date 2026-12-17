"""
Health checks (§99) and the admin dashboard (§114, §115).
"""

from __future__ import annotations

from django.db import connection
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.audit.models import AuditLog
from apps.audit.serializers import AuditLogSerializer
from apps.before_after.models import BeforeAfter
from apps.faq.models import Faq
from apps.leads.models import Lead
from apps.leads.serializers import LeadListSerializer
from apps.media_library.models import MediaAsset
from apps.pages.models import Page
from apps.partners.models import Partner
from apps.projects.models import Project
from apps.services.models import Service
from apps.videos.models import VideoMedia
from common.enums import ContentStatus, LeadStatus
from common.permissions import DashboardPermission, has_role

RECENT_LIMIT = 8


class HealthView(APIView):
    """
    GET /health/ — is the process up?

    Answers without touching the database on purpose: a liveness probe that
    fails when PostgreSQL is briefly unreachable makes the orchestrator restart
    a perfectly healthy web process. Readiness is the other endpoint's job.
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(responses={200: None}, description="Liveness probe.")
    def get(self, request):
        return Response({"status": "ok"})


class ReadinessView(APIView):
    """
    GET /health/ready/ — can this process serve traffic?

    Checks the database connection and nothing else. It reports up/down, never
    the host, the database name or the driver error text — a readiness endpoint
    is usually reachable from outside and must not describe the infrastructure
    (§99).
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(responses={200: None, 503: None}, description="Readiness probe.")
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
            database_ok = True
        except Exception:
            database_ok = False

        return Response(
            {"status": "ok" if database_ok else "degraded", "database": database_ok},
            status=200 if database_ok else 503,
        )


class DashboardView(APIView):
    """
    GET /api/v1/admin/dashboard/ (§114, §115).

    Counts of things that exist and a short list of what happened recently.
    Nothing is computed, estimated or projected — there is no analytics here,
    because there is no analytics data, and inventing a "conversion rate" from
    a lead table would be a fabrication (§114).
    """

    permission_classes = [DashboardPermission]
    throttle_scope = "admin"

    @extend_schema(responses={200: None}, description="Admin panel bosh sahifasi uchun sonlar.")
    def get(self, request):
        user = request.user
        can_see_leads = has_role(user, UserRole.ADMIN)

        content = {
            "services": _counts(Service),
            "projects": _counts(Project),
            "partners": _counts(Partner),
            "videos": _counts(VideoMedia),
            "before_after": _counts(BeforeAfter),
            "faqs": _counts(Faq),
            "pages": _counts(Page),
        }

        payload = {
            "content": content,
            "media": {
                "total": MediaAsset.objects.count(),
                "bytes": sum(
                    MediaAsset.objects.values_list("file_size", flat=True)[:5000]
                ),
            },
            "drafts_total": sum(item["draft"] for item in content.values()),
            "recent_drafts": _recent_drafts(),
        }

        # An editor has no access to leads, so the dashboard does not tell them
        # how many there are either — a count is still information about
        # customers (§109).
        if can_see_leads:
            payload["leads"] = {
                "total": Lead.objects.count(),
                "new": Lead.objects.filter(status=LeadStatus.NEW).count(),
                "undelivered": Lead.objects.filter(delivered=False).count(),
                **{
                    value: Lead.objects.filter(status=value).count()
                    for value, _ in LeadStatus.choices
                },
            }
            payload["recent_leads"] = LeadListSerializer(
                Lead.objects.select_related("service").order_by("-created_at")[:RECENT_LIMIT],
                many=True,
            ).data
            payload["recent_activity"] = AuditLogSerializer(
                AuditLog.objects.select_related("user").order_by("-created_at")[:RECENT_LIMIT],
                many=True,
            ).data

        return Response(payload)


def _counts(model) -> dict:
    """published / draft / archived / total for one content model."""
    queryset = model.objects.all()
    return {
        "total": queryset.count(),
        "published": queryset.filter(status=ContentStatus.PUBLISHED, is_enabled=True).count(),
        "draft": queryset.filter(status=ContentStatus.DRAFT).count(),
        "archived": queryset.filter(status=ContentStatus.ARCHIVED).count(),
    }


def _recent_drafts() -> list[dict]:
    """The unfinished work, across content types, newest first (§115)."""
    rows: list[dict] = []
    for model, entity in (
        (Service, "service"),
        (Project, "project"),
        (Partner, "partner"),
        (VideoMedia, "video"),
        (BeforeAfter, "before_after"),
        (Faq, "faq"),
    ):
        for item in model.objects.filter(status=ContentStatus.DRAFT).order_by("-updated_at")[:RECENT_LIMIT]:
            rows.append(
                {
                    "id": str(item.pk),
                    "entity": entity,
                    "label": str(item),
                    "updated_at": item.updated_at,
                }
            )
    rows.sort(key=lambda row: row["updated_at"], reverse=True)
    return rows[:RECENT_LIMIT]

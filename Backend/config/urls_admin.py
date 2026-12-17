"""
The admin API: `/api/v1/admin/…` (§13, §58).

Authentication is required for every route here — DRF's default permission is
`IsAuthenticated` (see settings.base) and each viewset narrows it further with
a role class. There is no route in this module that a logged-out client can
reach except the three under `auth/`.
"""

from __future__ import annotations

from django.urls import include, path
from rest_framework.routers import SimpleRouter

from apps.accounts.views import (
    CsrfView,
    LoginView,
    LogoutView,
    MeView,
    PasswordChangeView,
    RoleListView,
    UserViewSet,
)
from apps.audit.views import AuditLogViewSet
from apps.before_after.views import BeforeAfterAdminViewSet
from apps.core.views import DashboardView
from apps.faq.views import FaqAdminViewSet
from apps.leads.views import LeadAdminViewSet
from apps.media_library.views import MediaAssetViewSet
from apps.navigation.views import NavigationAdminViewSet
from apps.pages.views import (
    PageAdminViewSet,
    PageSectionAdminViewSet,
    ProcessStepAdminViewSet,
    StatAdminViewSet,
)
from apps.partners.views import PartnerAdminViewSet
from apps.projects.views import ProjectAdminViewSet, ProjectMediaAdminViewSet
from apps.seo.views import SeoEntryAdminViewSet
from apps.services.views import (
    ObjectTypeAdminViewSet,
    ServiceAdminViewSet,
    ServiceBlockAdminViewSet,
    ServiceImageAdminViewSet,
)
from apps.settings_app.views import SiteSettingsAdminView
from apps.videos.views import VideoAdminViewSet

router = SimpleRouter(trailing_slash=True)

# ── content ──────────────────────────────────────────────────────────────────
router.register("services", ServiceAdminViewSet, basename="admin-service")
router.register("service-blocks", ServiceBlockAdminViewSet, basename="admin-service-block")
router.register("service-images", ServiceImageAdminViewSet, basename="admin-service-image")
router.register("object-types", ObjectTypeAdminViewSet, basename="admin-object-type")
router.register("projects", ProjectAdminViewSet, basename="admin-project")
router.register("project-media", ProjectMediaAdminViewSet, basename="admin-project-media")
router.register("partners", PartnerAdminViewSet, basename="admin-partner")
router.register("videos", VideoAdminViewSet, basename="admin-video")
router.register("before-after", BeforeAfterAdminViewSet, basename="admin-before-after")
router.register("faqs", FaqAdminViewSet, basename="admin-faq")
router.register("pages", PageAdminViewSet, basename="admin-page")
router.register("page-sections", PageSectionAdminViewSet, basename="admin-page-section")
router.register("stats", StatAdminViewSet, basename="admin-stat")
router.register("process-steps", ProcessStepAdminViewSet, basename="admin-process-step")
router.register("navigation", NavigationAdminViewSet, basename="admin-navigation")
router.register("seo", SeoEntryAdminViewSet, basename="admin-seo")

# ── media, leads, people, history ────────────────────────────────────────────
router.register("media", MediaAssetViewSet, basename="admin-media")
router.register("leads", LeadAdminViewSet, basename="admin-lead")
router.register("users", UserViewSet, basename="admin-user")
router.register("audit-log", AuditLogViewSet, basename="admin-audit-log")

urlpatterns = [
    # Authentication (§8). `csrf` and `login` are the only unauthenticated
    # routes under /admin/.
    path("auth/csrf/", CsrfView.as_view(), name="admin-auth-csrf"),
    path("auth/login/", LoginView.as_view(), name="admin-auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="admin-auth-logout"),
    path("auth/me/", MeView.as_view(), name="admin-auth-me"),
    path("auth/password/", PasswordChangeView.as_view(), name="admin-auth-password"),
    path("roles/", RoleListView.as_view(), name="admin-roles"),
    path("site-settings/", SiteSettingsAdminView.as_view(), name="admin-site-settings"),
    path("dashboard/", DashboardView.as_view(), name="admin-dashboard"),
    path("", include(router.urls)),
]

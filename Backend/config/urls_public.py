"""
The public API: `/api/v1/public/…` (§11, §12).

Everything here is read-only and unauthenticated, with exactly one exception —
POST /leads/, which is how "Ariza qoldirish" reaches the office (§126).

Nothing in this module can reach a draft, a soft-deleted row, a lead, an audit
entry or an internal note. That is not a convention: the querysets come from
`Model.objects.live()` and the serializers list their fields explicitly.
"""

from __future__ import annotations

from django.urls import include, path
from rest_framework.routers import SimpleRouter

from apps.before_after.views import PublicBeforeAfterViewSet
from apps.faq.views import PublicFaqViewSet
from apps.leads.views import PublicLeadCreateView
from apps.navigation.views import PublicNavigationView
from apps.pages.views import PublicPageViewSet, PublicProcessStepViewSet, PublicStatViewSet
from apps.partners.views import PublicPartnerViewSet
from apps.projects.views import PublicProjectViewSet
from apps.seo.views import PublicSeoView
from apps.services.views import PublicObjectTypeViewSet, PublicServiceViewSet
from apps.settings_app.views import PublicSiteSettingsView
from apps.videos.views import PublicVideoViewSet

router = SimpleRouter(trailing_slash=True)
router.register("services", PublicServiceViewSet, basename="public-service")
router.register("projects", PublicProjectViewSet, basename="public-project")
router.register("partners", PublicPartnerViewSet, basename="public-partner")
router.register("videos", PublicVideoViewSet, basename="public-video")
router.register("before-after", PublicBeforeAfterViewSet, basename="public-before-after")
router.register("faqs", PublicFaqViewSet, basename="public-faq")
router.register("object-types", PublicObjectTypeViewSet, basename="public-object-type")
router.register("stats", PublicStatViewSet, basename="public-stat")
router.register("process-steps", PublicProcessStepViewSet, basename="public-process-step")
router.register("pages", PublicPageViewSet, basename="public-page")

urlpatterns = [
    path("site-settings/", PublicSiteSettingsView.as_view(), name="public-site-settings"),
    path("navigation/", PublicNavigationView.as_view(), name="public-navigation"),
    path("seo/", PublicSeoView.as_view(), name="public-seo"),
    path("leads/", PublicLeadCreateView.as_view(), name="public-lead-create"),
    path("", include(router.urls)),
]

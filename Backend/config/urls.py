"""
Root URL configuration.

    /health/                 liveness  (§99)
    /health/ready/           readiness
    /api/v1/public/…         the website reads this          (§12)
    /api/v1/admin/…          the CMS panel talks to this     (§13)
    /api/schema/, /api/docs/ OpenAPI                          (§70)
    /django-admin/           emergency console, super admins  (§71)
"""

from __future__ import annotations

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core.views import HealthView, ReadinessView
from common.permissions import IsStaffForDocs

# Django's own admin is deliberately not at /admin/: that path belongs to the
# custom panel's frontend, and having the two collide is a support call waiting
# to happen.
admin.site.site_header = "Clean Master — texnik konsol"
admin.site.site_title = "Clean Master"
admin.site.index_title = "Favqulodda boshqaruv"

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("health/ready/", ReadinessView.as_view(), name="health-ready"),
    path("django-admin/", admin.site.urls),
    path("api/v1/public/", include("config.urls_public")),
    path("api/v1/admin/", include("config.urls_admin")),
]

# ── OpenAPI (§70) ────────────────────────────────────────────────────────────
#
# In production the schema and the docs are behind a staff session unless
# API_DOCS_PUBLIC is explicitly turned on: the schema is a complete map of
# every admin endpoint, which is a gift to anyone probing the site.
if getattr(settings, "API_DOCS_ENABLED", True):
    urlpatterns += [
        path(
            "api/schema/",
            SpectacularAPIView.as_view(permission_classes=[IsStaffForDocs]),
            name="schema",
        ),
        path(
            "api/docs/",
            SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[IsStaffForDocs]),
            name="swagger-ui",
        ),
    ]

# Development only. In production Nginx (or object storage) serves /media/ —
# streaming user uploads through Django is slow and puts the application in the
# path of every image request (§97).
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

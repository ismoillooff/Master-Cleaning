"""
Tells drf-spectacular how this API authenticates.

Without it the generated schema describes every admin endpoint as
unauthenticated, and the "Authorize" button in /api/docs/ does nothing.
"""

from __future__ import annotations

from django.conf import settings
from drf_spectacular.extensions import OpenApiAuthenticationExtension


class CsrfSessionScheme(OpenApiAuthenticationExtension):
    target_class = "apps.accounts.authentication.CsrfSessionAuthentication"
    name = "cookieAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "apiKey",
            "in": "cookie",
            "name": settings.SESSION_COOKIE_NAME,
            "description": (
                "Sessiya cookie'si. `POST /api/v1/admin/auth/login/` orqali o'rnatiladi. "
                "O'zgartiruvchi so'rovlarda `X-CSRFToken` sarlavhasi ham majburiy."
            ),
        }

"""
Session-cookie authentication for the admin API (§2, §10).

── WHY COOKIES AND NOT JWT ──────────────────────────────────────────────────
The only client is a first-party admin panel talking to a backend the same
organisation runs. In that shape a JWT buys nothing and costs the two hardest
problems in token auth: where to store the token (localStorage is readable by
any XSS; a cookie is what we already have) and how to revoke it (a stateless
token stays valid until it expires, so "disable this account now" does not).

A Django session is HttpOnly, revocable by deleting one row, rotated on login
against fixation, and needs no refresh dance. CSRF is the tax, and DRF plus
Django's middleware already collect it.
"""

from __future__ import annotations

from rest_framework import exceptions
from rest_framework.authentication import SessionAuthentication


class CsrfSessionAuthentication(SessionAuthentication):
    """
    DRF's SessionAuthentication with an error a frontend developer can act on.

    The default message ("CSRF Failed: …") reads like a server fault; nine
    times out of ten it means the client did not send the X-CSRFToken header.
    """

    def enforce_csrf(self, request):
        try:
            super().enforce_csrf(request)
        except exceptions.PermissionDenied as exc:
            raise exceptions.PermissionDenied(
                detail=(
                    "CSRF tekshiruvi o'tmadi. Avval GET /api/v1/admin/auth/csrf/ ni chaqiring "
                    "va tokenni X-CSRFToken sarlavhasida yuboring."
                ),
                code="csrf_failed",
            ) from exc

"""
One error shape for the whole API (§63, §64).

    {
      "success": false,
      "error": {
        "code": "validation_error",
        "message": "Ma'lumotlar to'g'ri emas.",
        "fields": {"phone": ["Telefon raqami noto'g'ri."]}
      }
    }

A client can therefore branch on `error.code` and render `error.fields` next to
inputs without special-casing per endpoint. Unhandled exceptions become a
generic 500 with the same shape — the traceback goes to the log, never to the
response.
"""

from __future__ import annotations

import logging
from typing import Any

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger("cleanmaster")

# DRF exception -> stable machine-readable code.
_CODES: dict[type[Exception], str] = {
    exceptions.ParseError: "parse_error",
    exceptions.AuthenticationFailed: "authentication_failed",
    exceptions.NotAuthenticated: "not_authenticated",
    exceptions.PermissionDenied: "permission_denied",
    exceptions.NotFound: "not_found",
    exceptions.MethodNotAllowed: "method_not_allowed",
    exceptions.NotAcceptable: "not_acceptable",
    exceptions.UnsupportedMediaType: "unsupported_media_type",
    exceptions.Throttled: "throttled",
    exceptions.ValidationError: "validation_error",
}

_MESSAGES: dict[str, str] = {
    "not_authenticated": "Avval tizimga kiring.",
    "authentication_failed": "Login yoki parol noto'g'ri.",
    "permission_denied": "Bu amalni bajarish uchun ruxsatingiz yo'q.",
    "not_found": "So'ralgan ma'lumot topilmadi.",
    "validation_error": "Ma'lumotlar to'g'ri emas.",
    "throttled": "Juda ko'p so'rov yuborildi. Biroz kuting.",
    "server_error": "Serverda kutilmagan xatolik yuz berdi.",
}


def _flatten(detail: Any) -> tuple[str | None, dict[str, Any] | None]:
    """
    Split a DRF validation detail into (message, per-field errors).

    `{"phone": [...]}` becomes fields. A bare list — what
    `raise ValidationError("...")` produces — becomes the message, because
    there is no field to attach it to.
    """
    if isinstance(detail, dict):
        non_field = detail.get("non_field_errors") or detail.get("detail")
        message = None
        if isinstance(non_field, (list, tuple)) and non_field:
            message = str(non_field[0])
        elif isinstance(non_field, str):
            message = non_field
        return message, {
            key: value for key, value in detail.items()
            if key not in ("non_field_errors", "detail")
        }
    if isinstance(detail, (list, tuple)) and detail:
        return str(detail[0]), None
    if detail:
        return str(detail), None
    return None, None


def api_exception_handler(exc: Exception, context: dict) -> Response | None:
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = exceptions.PermissionDenied()

    response = drf_exception_handler(exc, context)

    if response is None:
        # Not a DRF exception: a real bug. Log it with the traceback and hand
        # the client a shape it can parse, without a word about what broke.
        view = context.get("view")
        logger.exception("Unhandled API exception in %s", view.__class__.__name__ if view else "?")
        return Response(
            {
                "success": False,
                "error": {"code": "server_error", "message": _MESSAGES["server_error"]},
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    # The exception's own code wins when it carries one — that is how a CSRF
    # failure reports `csrf_failed` rather than a generic `permission_denied`,
    # which is the difference between a frontend developer fixing it in a
    # minute and reading the auth code for an hour.
    detail = getattr(exc, "detail", None)
    code = (
        getattr(detail, "code", None)
        or _CODES.get(type(exc))
        or getattr(exc, "default_code", "error")
    )
    message, fields = _flatten(detail)

    error: dict[str, Any] = {
        "code": code,
        "message": message or _MESSAGES.get(code) or "Xatolik yuz berdi.",
    }
    if fields:
        error["fields"] = fields
    if isinstance(exc, exceptions.Throttled) and exc.wait is not None:
        error["retry_after"] = int(exc.wait)
        response["Retry-After"] = str(int(exc.wait))

    response.data = {"success": False, "error": error}
    return response

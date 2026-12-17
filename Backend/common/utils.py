"""Small helpers shared by views, serializers and services."""

from __future__ import annotations

from typing import Any

from django.conf import settings


def resolve_locale(request) -> str:
    """
    Which language a public response should be rendered in (§112).

    `?lang=` wins because it is explicit and cacheable; Accept-Language is the
    fallback so a plain fetch from the browser still gets something sensible.
    Anything unrecognised resolves to Uzbek rather than erroring — a visitor
    should never see a 400 because of their browser settings.
    """
    languages = settings.CONTENT_LANGUAGES
    default = settings.DEFAULT_CONTENT_LANGUAGE

    if request is None:
        return default

    explicit = (request.query_params.get("lang") if hasattr(request, "query_params") else None) or (
        request.GET.get("lang") if hasattr(request, "GET") else None
    )
    if explicit and explicit.lower() in languages:
        return explicit.lower()

    header = request.headers.get("Accept-Language", "") if hasattr(request, "headers") else ""
    for chunk in header.split(","):
        code = chunk.split(";")[0].strip().lower()[:2]
        if code in languages:
            return code

    return default


def localized(instance: Any, base: str, locale: str, *, default_locale: str | None = None) -> str:
    """
    Read `<base>_<locale>`, falling back to the source language.

    A Russian visitor seeing one Uzbek line is a much smaller failure than
    seeing an empty section, so an untranslated field falls back rather than
    rendering blank.
    """
    default_locale = default_locale or settings.DEFAULT_CONTENT_LANGUAGE
    value = getattr(instance, f"{base}_{locale}", "") or ""
    if not str(value).strip() and locale != default_locale:
        value = getattr(instance, f"{base}_{default_locale}", "") or ""
    return value


def client_ip(request) -> str | None:
    """
    Best-effort client address, used for throttling keys and the audit log.

    X-Forwarded-For is only consulted when the deployment declares it is behind
    a proxy that sets it — otherwise any client could spoof the header and pick
    its own rate-limit bucket.
    """
    if request is None:
        return None
    if getattr(settings, "USE_X_FORWARDED_HOST", False) or hasattr(settings, "SECURE_PROXY_SSL_HEADER"):
        forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if forwarded:
            return forwarded.split(",")[0].strip()[:45]
    remote = request.META.get("REMOTE_ADDR")
    return remote[:45] if remote else None


def absolute_url(request, url: str | None) -> str | None:
    """Turn a storage-relative media URL into one the frontend can use (§113)."""
    if not url:
        return None
    if url.startswith(("http://", "https://")):
        return url
    if request is not None:
        return request.build_absolute_uri(url)
    base = settings.SITE_URL.rstrip("/")
    return f"{base}{url}"


def truncate(value: str | None, length: int = 120) -> str:
    text = (value or "").strip()
    return text if len(text) <= length else f"{text[: length - 1]}…"

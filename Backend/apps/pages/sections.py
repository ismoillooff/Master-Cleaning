"""
Schemas for `PageSection.data` (§19).

The rule §19 sets is that this is NOT an arbitrary HTML page builder. An editor
composes a page from a fixed set of section types, each with a known set of
options; they cannot invent a section and they cannot put markup where a
heading belongs. That is what keeps the premium frontend design intact while
still making the page editable.

Sections that render a collection — SERVICES, PARTNERS, PROJECTS — carry only
presentation options here. The rows themselves come from their own tables, so
publishing a service makes it appear without anyone editing the home page.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from django.core.exceptions import ValidationError

from common.enums import PageSectionType

MAX_TEXT = 6000


def _text(max_length: int = MAX_TEXT) -> Callable[[Any, str], Any]:
    def check(value: Any, key: str):
        if not isinstance(value, str):
            raise ValidationError({key: "Matn bo'lishi kerak."})
        if len(value) > max_length:
            raise ValidationError({key: f"Matn juda uzun (maksimum {max_length} belgi)."})
        return value

    return check


def _bool(value: Any, key: str):
    if not isinstance(value, bool):
        raise ValidationError({key: "true yoki false bo'lishi kerak."})
    return value


def _limit(value: Any, key: str):
    if not isinstance(value, int) or isinstance(value, bool):
        raise ValidationError({key: "Butun son bo'lishi kerak."})
    if not 1 <= value <= 60:
        raise ValidationError({key: "1 va 60 orasida bo'lishi kerak."})
    return value


def _uuid(value: Any, key: str):
    import uuid as uuid_module

    try:
        return str(uuid_module.UUID(str(value)))
    except (ValueError, AttributeError, TypeError) as exc:
        raise ValidationError({key: "To'g'ri id bo'lishi kerak."}) from exc


def _choice(*allowed: str) -> Callable[[Any, str], Any]:
    def check(value: Any, key: str):
        if value not in allowed:
            raise ValidationError({key: f"Ruxsat etilgan qiymatlar: {', '.join(allowed)}"})
        return value

    return check


def _url(value: Any, key: str):
    from common.validators import validate_external_url

    if not isinstance(value, str):
        raise ValidationError({key: "Havola matn bo'lishi kerak."})
    validate_external_url(value)
    return value


_HEADING = {"title_uz": _text(200), "title_ru": _text(200), "subtitle_uz": _text(400), "subtitle_ru": _text(400)}
_COLLECTION = {**_HEADING, "limit": _limit, "featured_only": _bool}

SCHEMAS: dict[str, tuple[tuple[str, ...], dict[str, Callable[[Any, str], Any]]]] = {
    # The hero stores WHAT is shown. Motion, device rules and GSAP timelines
    # stay in the frontend — see §124 / §125.
    PageSectionType.HERO: (
        (),
        {
            **_HEADING,
            "cta_label_uz": _text(60),
            "cta_label_ru": _text(60),
            "video_url": _url,
            "poster_id": _uuid,
        },
    ),
    PageSectionType.TEXT: ((), {**_HEADING, "body_uz": _text(), "body_ru": _text()}),
    PageSectionType.STATS: ((), dict(_HEADING)),
    PageSectionType.SERVICES: ((), dict(_COLLECTION)),
    PageSectionType.PARTNERS: ((), dict(_HEADING)),
    PageSectionType.PROJECTS: ((), dict(_COLLECTION)),
    PageSectionType.VIDEO_LIBRARY: ((), dict(_COLLECTION)),
    PageSectionType.BEFORE_AFTER: (
        (),
        {
            **_COLLECTION,
            "category": _choice("post-construction", "facade", "marble", "floor", "general"),
        },
    ),
    PageSectionType.PROCESS: ((), dict(_HEADING)),
    PageSectionType.FAQ: (
        (),
        {**_COLLECTION, "category": _choice("general", "services", "outsourcing", "pricing")},
    ),
    PageSectionType.CTA: (
        (),
        {
            **_HEADING,
            "text_uz": _text(600),
            "text_ru": _text(600),
            "button_label_uz": _text(60),
            "button_label_ru": _text(60),
        },
    ),
    PageSectionType.OUTSOURCING: ((), {**_HEADING, "body_uz": _text(), "body_ru": _text()}),
}


def validate_section_data(section_type: str, data: Any) -> dict:
    if section_type not in SCHEMAS:
        raise ValidationError({"section_type": f"Noma'lum bo'lim turi: {section_type}"})
    if not isinstance(data, dict):
        raise ValidationError({"data": "Bo'lim ma'lumoti obyekt bo'lishi kerak."})

    required, checkers = SCHEMAS[section_type]

    unknown = set(data) - set(checkers)
    if unknown:
        raise ValidationError(
            {"data": f"`{section_type}` bo'limi uchun ruxsat etilmagan maydon: {', '.join(sorted(unknown))}"}
        )

    missing = [key for key in required if key not in data or data[key] in ("", None, [])]
    if missing:
        raise ValidationError({"data": f"Majburiy maydonlar to'ldirilmagan: {', '.join(missing)}"})

    return {key: checkers[key](value, key) for key, value in data.items()}

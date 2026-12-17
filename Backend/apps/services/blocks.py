"""
Schema validation for `ServiceBlock.data` (§19, §21).

A JSONField without a schema is an unvalidated content blob, which is exactly
what §19 forbids: the frontend would have to defend against every possible
shape, and a typo in the admin would surface as a blank section on the live
site rather than as an error at save time.

Each block type declares the keys it accepts, which of them are required and
how each is checked. Unknown keys are rejected rather than ignored — silently
dropping a field an editor filled in is worse than telling them it is not a
field.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from django.core.exceptions import ValidationError

from common.enums import ServiceBlockType

MAX_TEXT = 8000
MAX_ITEMS = 40


# ── field checkers ───────────────────────────────────────────────────────────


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


def _uuid(value: Any, key: str):
    import uuid as uuid_module

    try:
        return str(uuid_module.UUID(str(value)))
    except (ValueError, AttributeError, TypeError) as exc:
        raise ValidationError({key: "To'g'ri id bo'lishi kerak."}) from exc


def _uuid_list(value: Any, key: str):
    if not isinstance(value, list):
        raise ValidationError({key: "Ro'yxat bo'lishi kerak."})
    if len(value) > MAX_ITEMS:
        raise ValidationError({key: f"Maksimum {MAX_ITEMS} ta element."})
    return [_uuid(item, key) for item in value]


def _string_pairs(value: Any, key: str):
    """A list of `{title_uz, title_ru, text_uz, text_ru}` style objects."""
    if not isinstance(value, list):
        raise ValidationError({key: "Ro'yxat bo'lishi kerak."})
    if len(value) > MAX_ITEMS:
        raise ValidationError({key: f"Maksimum {MAX_ITEMS} ta element."})

    allowed = {"title_uz", "title_ru", "text_uz", "text_ru", "number"}
    cleaned = []
    for index, item in enumerate(value):
        if not isinstance(item, dict):
            raise ValidationError({key: f"{index + 1}-element obyekt bo'lishi kerak."})
        unknown = set(item) - allowed
        if unknown:
            raise ValidationError(
                {key: f"{index + 1}-elementda ruxsat etilmagan maydon: {', '.join(sorted(unknown))}"}
            )
        for field, field_value in item.items():
            if not isinstance(field_value, str) or len(field_value) > 500:
                raise ValidationError({key: f"{index + 1}-element `{field}` maydoni noto'g'ri."})
        cleaned.append(item)
    return cleaned


# ── per-type schemas ─────────────────────────────────────────────────────────

#   type -> (required keys, {key: checker})
SCHEMAS: dict[str, tuple[tuple[str, ...], dict[str, Callable[[Any, str], Any]]]] = {
    ServiceBlockType.TEXT: (
        ("body_uz",),
        {
            "title_uz": _text(200),
            "title_ru": _text(200),
            "body_uz": _text(),
            "body_ru": _text(),
        },
    ),
    ServiceBlockType.FEATURES: (
        ("items",),
        {"title_uz": _text(200), "title_ru": _text(200), "items": _string_pairs},
    ),
    ServiceBlockType.IMAGE: (
        ("media_id",),
        {"media_id": _uuid, "caption_uz": _text(300), "caption_ru": _text(300), "full_width": _bool},
    ),
    ServiceBlockType.GALLERY: (
        ("media_ids",),
        {"media_ids": _uuid_list, "title_uz": _text(200), "title_ru": _text(200)},
    ),
    ServiceBlockType.BEFORE_AFTER: (
        ("before_after_ids",),
        {"before_after_ids": _uuid_list, "title_uz": _text(200), "title_ru": _text(200)},
    ),
    ServiceBlockType.VIDEOS: (
        ("video_ids",),
        {"video_ids": _uuid_list, "title_uz": _text(200), "title_ru": _text(200)},
    ),
    ServiceBlockType.PROCESS: (
        ("items",),
        {"title_uz": _text(200), "title_ru": _text(200), "items": _string_pairs},
    ),
    ServiceBlockType.CTA: (
        (),
        {
            "title_uz": _text(200),
            "title_ru": _text(200),
            "text_uz": _text(600),
            "text_ru": _text(600),
            "button_label_uz": _text(60),
            "button_label_ru": _text(60),
        },
    ),
    ServiceBlockType.FAQ: (
        ("faq_ids",),
        {"faq_ids": _uuid_list, "title_uz": _text(200), "title_ru": _text(200)},
    ),
}


def validate_block_data(block_type: str, data: Any) -> dict:
    """Returns the cleaned payload, or raises ValidationError."""
    if block_type not in SCHEMAS:
        raise ValidationError({"block_type": f"Noma'lum blok turi: {block_type}"})
    if not isinstance(data, dict):
        raise ValidationError({"data": "Blok ma'lumoti obyekt bo'lishi kerak."})

    required, checkers = SCHEMAS[block_type]

    unknown = set(data) - set(checkers)
    if unknown:
        raise ValidationError(
            {"data": f"`{block_type}` bloki uchun ruxsat etilmagan maydon: {', '.join(sorted(unknown))}"}
        )

    missing = [key for key in required if key not in data or data[key] in ("", None, [])]
    if missing:
        raise ValidationError({"data": f"Majburiy maydonlar to'ldirilmagan: {', '.join(missing)}"})

    return {key: checkers[key](value, key) for key, value in data.items()}

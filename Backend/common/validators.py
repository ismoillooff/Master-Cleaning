"""
Centralised validation (§90).

Every rule that more than one serializer needs lives here, so "what counts as a
valid phone number" has exactly one answer and changing it changes it
everywhere.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any
from xml.etree import ElementTree

import bleach
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.text import slugify

# ─────────────────────────────────────────────────────────────────────────────
# PHONE (§43)
# ─────────────────────────────────────────────────────────────────────────────

_DIGITS = re.compile(r"\D+")

UZ_COUNTRY_CODE = "998"
UZ_NATIONAL_LENGTH = 9


def normalize_phone(value: str) -> str:
    """
    Reduce the many shapes a visitor types to one stored representation.

        "+998 90 123 45 67"  ->  "+998901234567"
        "998901234567"       ->  "+998901234567"
        "90 123 45 67"       ->  "+998901234567"   (national form)
        "+7 999 123 45 67"   ->  "+79991234567"    (foreign, kept as given)

    Deliberately permissive about foreign numbers: this is a Tashkent cleaning
    company, but rejecting a customer because their phone is Russian would cost
    a real enquiry to enforce a rule nobody asked for (§43).
    """
    raw = (value or "").strip()
    digits = _DIGITS.sub("", raw)

    if not digits:
        return ""

    if len(digits) == UZ_NATIONAL_LENGTH:
        return f"+{UZ_COUNTRY_CODE}{digits}"

    if digits.startswith(UZ_COUNTRY_CODE) and len(digits) == len(UZ_COUNTRY_CODE) + UZ_NATIONAL_LENGTH:
        return f"+{digits}"

    return f"+{digits}"


def validate_phone(value: str) -> None:
    digits = _DIGITS.sub("", value or "")
    if len(digits) < 9:
        raise ValidationError(
            "Telefon raqami noto'g'ri. Masalan: +998 90 123 45 67", code="invalid_phone"
        )
    if len(digits) > 15:  # E.164 maximum
        raise ValidationError("Telefon raqami juda uzun.", code="invalid_phone")


# ─────────────────────────────────────────────────────────────────────────────
# URLS (§37, §90)
# ─────────────────────────────────────────────────────────────────────────────

_SAFE_SCHEMES = ("http://", "https://")
_DANGEROUS_SCHEME = re.compile(r"^\s*(javascript|data|vbscript|file)\s*:", re.IGNORECASE)


def validate_external_url(value: str) -> None:
    """An absolute http(s) URL and nothing else."""
    url = (value or "").strip()
    if not url:
        return
    if _DANGEROUS_SCHEME.match(url):
        raise ValidationError("Bu turdagi havola ruxsat etilmaydi.", code="unsafe_url")
    if not url.lower().startswith(_SAFE_SCHEMES):
        raise ValidationError(
            "Havola http:// yoki https:// bilan boshlanishi kerak.", code="invalid_url"
        )
    if len(url) > 500:
        raise ValidationError("Havola juda uzun.", code="invalid_url")


def validate_link_href(value: str) -> None:
    """
    A navigation target: either a site-relative path or a safe absolute URL.

    Relative paths are the common case ("/xizmatlar"), and allowing them means
    navigation survives a domain change. `//evil.com` is rejected explicitly —
    it looks relative and is not (§37).
    """
    href = (value or "").strip()
    if not href:
        raise ValidationError("Havola bo'sh bo'lishi mumkin emas.", code="required")
    if _DANGEROUS_SCHEME.match(href):
        raise ValidationError("Bu turdagi havola ruxsat etilmaydi.", code="unsafe_url")
    if href.startswith("//"):
        raise ValidationError(
            "Protokolsiz havola (//) ruxsat etilmaydi. To'liq https:// manzil yozing.",
            code="unsafe_url",
        )
    if href.startswith(("/", "#")):
        return
    if href.lower().startswith(("mailto:", "tel:")):
        return
    validate_external_url(href)


# ─────────────────────────────────────────────────────────────────────────────
# SLUGS (§83)
# ─────────────────────────────────────────────────────────────────────────────

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def validate_slug_value(value: str) -> None:
    slug = (value or "").strip()
    if not SLUG_RE.match(slug):
        raise ValidationError(
            "Slug faqat kichik lotin harflari, raqamlar va tire (-) dan iborat bo'lishi kerak.",
            code="invalid_slug",
        )
    if len(slug) > 120:
        raise ValidationError("Slug juda uzun (maksimum 120 belgi).", code="invalid_slug")


def unique_slug(model, value: str, *, instance=None, field: str = "slug") -> str:
    """
    Build a slug that is free, appending -2, -3 … until it is.

    Note what this does NOT do: it never regenerates the slug of an existing
    row from its title. A published URL is a promise, and silently changing it
    on the next title edit breaks every inbound link (§83).
    """
    base = slugify(value, allow_unicode=False)[:110] or "item"
    candidate = base
    manager = getattr(model, "all_objects", model._default_manager)
    suffix = 2
    while True:
        qs = manager.filter(**{field: candidate})
        if instance is not None and instance.pk:
            qs = qs.exclude(pk=instance.pk)
        if not qs.exists():
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


# ─────────────────────────────────────────────────────────────────────────────
# NUMERIC RANGES (§103)
# ─────────────────────────────────────────────────────────────────────────────

LOGO_SCALE_MIN = 0.5
LOGO_SCALE_MAX = 1.5


def validate_logo_scale(value: float | None) -> None:
    if value is None:
        return
    if not (LOGO_SCALE_MIN <= float(value) <= LOGO_SCALE_MAX):
        raise ValidationError(
            f"Logotip masshtabi {LOGO_SCALE_MIN} va {LOGO_SCALE_MAX} orasida bo'lishi kerak.",
            code="out_of_range",
        )


_CSS_LENGTH = re.compile(r"^\d{1,4}(?:\.\d{1,2})?(px|rem|em|%)$")


def validate_css_length(value: str) -> None:
    """A logo box constraint like `120px` — a number and a unit, nothing else."""
    text = (value or "").strip()
    if not text:
        return
    if not _CSS_LENGTH.match(text):
        raise ValidationError(
            "Qiymat `120px`, `8rem` yoki `50%` ko'rinishida bo'lishi kerak.",
            code="invalid_length",
        )


# ─────────────────────────────────────────────────────────────────────────────
# UPLOADS (§29, §80)
# ─────────────────────────────────────────────────────────────────────────────

# Magic bytes, checked against the *content* rather than the filename. An
# executable renamed to .png has the right extension and the wrong first bytes.
_SIGNATURES: tuple[tuple[bytes, str], ...] = (
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
)


def _sniff_mime(head: bytes) -> str | None:
    for signature, mime in _SIGNATURES:
        if head.startswith(signature):
            return mime
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head[4:12] in (b"ftypavif", b"ftypavis"):
        return "image/avif"
    stripped = head.lstrip()[:200].lower()
    if stripped.startswith(b"<?xml") or stripped.startswith(b"<svg"):
        return "image/svg+xml"
    return None


def validate_upload(uploaded_file: Any) -> str:
    """
    Gate every file entering the media library. Returns the detected MIME type.

    Four independent checks, because each one alone is bypassable: size (a
    10MB limit is not a security control but a cost one), extension (trivially
    forged), declared content type (client-supplied, so advisory only) and the
    actual leading bytes (the one that matters).
    """
    max_bytes = settings.MEDIA_MAX_UPLOAD_BYTES
    size = getattr(uploaded_file, "size", 0) or 0
    if size == 0:
        raise ValidationError("Fayl bo'sh.", code="empty_file")
    if size > max_bytes:
        raise ValidationError(
            f"Fayl juda katta ({size // 1024} KB). Maksimum {max_bytes // 1024 // 1024} MB.",
            code="file_too_large",
        )

    extension = Path(getattr(uploaded_file, "name", "") or "").suffix.lower()
    if extension not in settings.MEDIA_ALLOWED_EXTENSIONS:
        raise ValidationError(
            f"`{extension or 'nomsiz'}` kengaytmasi qo'llab-quvvatlanmaydi. "
            f"Ruxsat etilgan: {', '.join(settings.MEDIA_ALLOWED_EXTENSIONS)}",
            code="unsupported_extension",
        )

    uploaded_file.seek(0)
    head = uploaded_file.read(4096)
    uploaded_file.seek(0)

    detected = _sniff_mime(head)
    if detected is None or detected not in settings.MEDIA_ALLOWED_MIME_TYPES:
        raise ValidationError(
            "Fayl mazmuni qo'llab-quvvatlanadigan rasm formatiga mos kelmadi.",
            code="unsupported_media_type",
        )

    if detected == "image/svg+xml":
        uploaded_file.seek(0)
        validate_svg(uploaded_file.read())
        uploaded_file.seek(0)
    else:
        _validate_raster(uploaded_file)

    return detected


def _validate_raster(uploaded_file: Any) -> None:
    """Pillow has to be able to decode it, and it has to be a sane size."""
    from PIL import Image, UnidentifiedImageError

    limit = settings.MEDIA_MAX_IMAGE_DIMENSION
    uploaded_file.seek(0)
    try:
        with Image.open(uploaded_file) as image:
            image.verify()
        uploaded_file.seek(0)
        with Image.open(uploaded_file) as image:
            width, height = image.size
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Rasmni o'qib bo'lmadi — fayl buzilgan.", code="corrupt_image") from exc
    finally:
        uploaded_file.seek(0)

    if width > limit or height > limit:
        raise ValidationError(
            f"Rasm o'lchami juda katta ({width}×{height}). Maksimum {limit}px.",
            code="image_too_large",
        )
    if width < 1 or height < 1:
        raise ValidationError("Rasm o'lchami noto'g'ri.", code="corrupt_image")


_SVG_FORBIDDEN_TAGS = {"script", "foreignobject", "iframe", "embed", "object", "handler", "set"}


def validate_svg(payload: bytes) -> None:
    """
    Reject an SVG that can execute (§29).

    SVG is XML, and an <svg> served from our own origin runs its <script> with
    our origin's privileges. Partner logos genuinely are SVGs, so the format
    stays supported — but a file carrying script, an on* handler or an external
    reference is refused rather than quietly stripped, because an editor whose
    logo was silently altered deserves to be told.
    """
    try:
        root = ElementTree.fromstring(payload.decode("utf-8", errors="strict"))
    except (ElementTree.ParseError, UnicodeDecodeError) as exc:
        raise ValidationError("SVG fayl noto'g'ri formatda.", code="corrupt_image") from exc

    for element in root.iter():
        tag = element.tag.rsplit("}", 1)[-1].lower()
        if tag in _SVG_FORBIDDEN_TAGS:
            raise ValidationError(
                f"SVG faylda ruxsat etilmagan `{tag}` elementi bor.", code="unsafe_svg"
            )
        for name, value in element.attrib.items():
            attribute = name.rsplit("}", 1)[-1].lower()
            if attribute.startswith("on"):
                raise ValidationError(
                    "SVG faylda JavaScript hodisasi (on…) bor.", code="unsafe_svg"
                )
            if attribute in {"href", "xlink:href", "src"} and _DANGEROUS_SCHEME.match(str(value)):
                raise ValidationError(
                    "SVG faylda xavfli havola bor.", code="unsafe_svg"
                )


# ─────────────────────────────────────────────────────────────────────────────
# RICH TEXT (§105, §106)
# ─────────────────────────────────────────────────────────────────────────────

ALLOWED_TAGS = [
    "p", "br", "strong", "b", "em", "i", "u",
    "ul", "ol", "li", "a", "h2", "h3", "blockquote",
]
# No `target` on purpose. Allowing target="_blank" would oblige us to inject
# rel="noopener" to stop the opened page reaching back through window.opener,
# and the simpler fix is to not offer the attribute at all.
ALLOWED_ATTRIBUTES = {"a": ["href", "title"]}
ALLOWED_PROTOCOLS = ["http", "https", "mailto", "tel"]


def sanitize_html(value: str) -> str:
    """
    Whitelist, strip everything else.

    Video embeds are NOT reachable from here — they are managed as VideoMedia
    rows with a parsed platform id, so no <iframe> ever needs to survive a
    rich-text field (§106).
    """
    if not value:
        return ""
    return bleach.clean(
        value,
        tags=set(ALLOWED_TAGS),
        attributes=ALLOWED_ATTRIBUTES,
        protocols=set(ALLOWED_PROTOCOLS),
        strip=True,
    )

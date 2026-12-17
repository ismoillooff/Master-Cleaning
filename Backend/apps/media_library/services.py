"""
Media ingestion and dependency checking (§29, §30, §102).

Views stay thin: they validate permissions, hand the file here, and return
whatever comes back.
"""

from __future__ import annotations

import hashlib
import io
import logging
from typing import Any

from django.core.files.base import ContentFile
from django.db import transaction

from common.enums import MediaType

from .models import MediaAsset

logger = logging.getLogger("cleanmaster")

THUMBNAIL_MAX_EDGE = 640


def checksum_of(uploaded_file: Any) -> str:
    digest = hashlib.sha256()
    uploaded_file.seek(0)
    for chunk in iter(lambda: uploaded_file.read(65536), b""):
        digest.update(chunk)
    uploaded_file.seek(0)
    return digest.hexdigest()


def _dimensions(uploaded_file: Any, mime_type: str) -> tuple[int | None, int | None]:
    """
    Intrinsic size, recorded at upload time.

    Every consumer needs it — the frontend to reserve layout space, the admin
    to warn about a 40-megapixel photograph — and reading it once here beats
    every caller opening the file again. SVG has no intrinsic pixel size, so it
    honestly reports none rather than a guess.
    """
    if mime_type == "image/svg+xml":
        return None, None
    from PIL import Image

    uploaded_file.seek(0)
    try:
        with Image.open(uploaded_file) as image:
            return image.width, image.height
    except Exception:  # pragma: no cover - validate_upload already rejected these
        return None, None
    finally:
        uploaded_file.seek(0)


def _build_thumbnail(uploaded_file: Any, mime_type: str) -> ContentFile | None:
    """A WebP derivative for admin grids. Failure is not fatal (§30)."""
    if mime_type == "image/svg+xml":
        return None
    from PIL import Image

    uploaded_file.seek(0)
    try:
        with Image.open(uploaded_file) as image:
            image = image.convert("RGBA" if image.mode in ("RGBA", "LA", "P") else "RGB")
            image.thumbnail((THUMBNAIL_MAX_EDGE, THUMBNAIL_MAX_EDGE))
            buffer = io.BytesIO()
            image.save(buffer, format="WEBP", quality=82, method=4)
            return ContentFile(buffer.getvalue())
    except Exception:
        logger.warning("Thumbnail yaratilmadi", exc_info=True)
        return None
    finally:
        uploaded_file.seek(0)


@transaction.atomic
def create_asset(
    uploaded_file: Any,
    *,
    mime_type: str,
    user=None,
    media_type: str | None = None,
    **fields,
) -> tuple[MediaAsset, bool]:
    """
    Store a validated upload. Returns `(asset, created)`.

    Re-uploading a file that is already in the library returns the existing row
    instead of a duplicate — an editor who cannot remember whether they already
    uploaded the logo gets the same asset either way.
    """
    digest = checksum_of(uploaded_file)

    existing = MediaAsset.objects.filter(checksum=digest).first()
    if existing is not None:
        return existing, False

    width, height = _dimensions(uploaded_file, mime_type)
    asset = MediaAsset(
        checksum=digest,
        mime_type=mime_type,
        original_filename=(getattr(uploaded_file, "name", "") or "")[:255],
        file_size=getattr(uploaded_file, "size", 0) or 0,
        width=width,
        height=height,
        media_type=media_type or MediaType.IMAGE,
        uploaded_by=user if getattr(user, "is_authenticated", False) else None,
        **fields,
    )
    asset.file.save(getattr(uploaded_file, "name", "upload"), uploaded_file, save=False)

    thumbnail = _build_thumbnail(uploaded_file, mime_type)
    if thumbnail is not None:
        asset.thumbnail.save("thumb.webp", thumbnail, save=False)

    asset.save()
    return asset, True


def usages(asset: MediaAsset) -> list[dict]:
    """
    Everything currently pointing at this asset (§102).

    Derived from Django's relation graph rather than a hand-written list, so a
    model added next month is covered without anyone remembering to update this
    function.
    """
    found: list[dict] = []
    for relation in asset._meta.related_objects:
        model = relation.related_model
        field = relation.field.name
        manager = getattr(model, "objects", model._default_manager)
        try:
            rows = manager.filter(**{field: asset})
            count = rows.count()
        except Exception:  # pragma: no cover - defensive
            continue
        if count:
            found.append(
                {
                    "model": model._meta.verbose_name,
                    "model_key": model._meta.model_name,
                    "field": field,
                    "count": count,
                    "examples": [str(row) for row in rows[:3]],
                }
            )
    return found

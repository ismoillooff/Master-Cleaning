"""
Test helpers.

Plain functions rather than a factory library: the suite needs four kinds of
user and a handful of content rows, and a dependency to produce them would be
more machinery than the thing it builds.
"""

from __future__ import annotations

import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import UserRole
from apps.before_after.models import BeforeAfter
from apps.faq.models import Faq
from apps.media_library.models import MediaAsset
from apps.partners.models import Partner
from apps.projects.models import Project
from apps.services.models import Service
from apps.videos.models import VideoMedia
from common.enums import ContentStatus

User = get_user_model()

PASSWORD = "TestParol!2026x"


def make_user(role: str = UserRole.EDITOR, **extra):
    email = extra.pop("email", f"{role}@cleanmaster.test")
    return User.objects.create_user(
        email=email, password=PASSWORD, full_name=f"Test {role}", role=role, **extra
    )


def viewer():
    return make_user(UserRole.VIEWER)


def editor():
    return make_user(UserRole.EDITOR)


def admin_user():
    return make_user(UserRole.ADMIN)


def super_admin():
    return make_user(UserRole.SUPER_ADMIN)


def make_service(**overrides) -> Service:
    defaults = {
        "slug": "test-xizmat",
        "title_uz": "Test xizmat",
        "title_ru": "Тестовая услуга",
        "summary_uz": "Qisqacha",
        "status": ContentStatus.DRAFT,
        "number": "01",
    }
    return Service.objects.create(**{**defaults, **overrides})


def make_partner(**overrides) -> Partner:
    defaults = {"name": "Test hamkor", "status": ContentStatus.DRAFT}
    return Partner.objects.create(**{**defaults, **overrides})


def make_project(**overrides) -> Project:
    defaults = {"slug": "test-loyiha", "title_uz": "Test loyiha", "status": ContentStatus.DRAFT}
    return Project.objects.create(**{**defaults, **overrides})


def make_faq(**overrides) -> Faq:
    defaults = {
        "question_uz": "Savol?",
        "answer_uz": "Javob.",
        "status": ContentStatus.PUBLISHED,
    }
    return Faq.objects.create(**{**defaults, **overrides})


def make_before_after(**overrides) -> BeforeAfter:
    """Deliberately imageless by default — the incomplete case is the interesting one."""
    defaults = {"title_uz": "Oldin/keyin", "status": ContentStatus.DRAFT}
    return BeforeAfter.objects.create(**{**defaults, **overrides})


def make_video(**overrides) -> VideoMedia:
    defaults = {
        "platform": "youtube",
        "external_id": "dQw4w9WgXcQ",
        "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "canonical_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "title_uz": "Test video",
        "status": ContentStatus.PUBLISHED,
    }
    return VideoMedia.objects.create(**{**defaults, **overrides})


# ── files ────────────────────────────────────────────────────────────────────


def png_bytes(width: int = 24, height: int = 24) -> bytes:
    """A real PNG, so Pillow's verify() has something valid to read."""
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (width, height), (10, 120, 90)).save(buffer, format="PNG")
    return buffer.getvalue()


def png_upload(name: str = "test.png", **kwargs) -> SimpleUploadedFile:
    return SimpleUploadedFile(name, png_bytes(**kwargs), content_type="image/png")


def make_media(**overrides) -> MediaAsset:
    """
    `size` varies the pixels, not just the filename.

    `create_asset` deduplicates by checksum, so two uploads of the same 24×24
    square come back as ONE asset however they are named — which quietly turns
    "a before and an after" into "the same image twice". Tests that need two
    distinct assets must ask for two distinct sizes.
    """
    from apps.media_library.services import create_asset

    size = overrides.pop("size", 24)
    asset, _ = create_asset(
        png_upload(overrides.pop("name", "asset.png"), width=size, height=size),
        mime_type="image/png",
        **overrides,
    )
    return asset

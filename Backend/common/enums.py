"""
The value sets the database columns are allowed to hold.

Declared once and imported everywhere — models, serializers, filters, the
Django admin and the tests all read the same list, so adding a status is one
edit rather than a search for every place that spelled it out.
"""

from __future__ import annotations

from django.db import models


class ContentStatus(models.TextChoices):
    """
    The publishing lifecycle every editable entity shares (§15).

    ARCHIVED is distinct from soft-deleted on purpose: archived content was
    deliberately retired by an editor and is listed as such, whereas a
    soft-deleted row is gone from the admin's normal view and only reachable
    through the trash. Both are invisible to the public API.
    """

    DRAFT = "draft", "Qoralama"
    PUBLISHED = "published", "Nashr qilingan"
    ARCHIVED = "archived", "Arxivlangan"


class Locale(models.TextChoices):
    UZ = "uz", "O'zbekcha"
    RU = "ru", "Ruscha"


class VideoPlatform(models.TextChoices):
    YOUTUBE = "youtube", "YouTube"
    INSTAGRAM = "instagram", "Instagram"


class LeadStatus(models.TextChoices):
    NEW = "new", "Yangi"
    CONTACTED = "contacted", "Bog'lanildi"
    QUALIFIED = "qualified", "Sifatli"
    COMPLETED = "completed", "Yakunlandi"
    REJECTED = "rejected", "Rad etildi"


class AuditAction(models.TextChoices):
    LOGIN = "login", "Tizimga kirdi"
    LOGOUT = "logout", "Tizimdan chiqdi"
    CREATE = "create", "Yaratdi"
    UPDATE = "update", "Tahrirladi"
    PUBLISH = "publish", "Nashr qildi"
    UNPUBLISH = "unpublish", "Nashrdan oldi"
    ARCHIVE = "archive", "Arxivladi"
    DELETE = "delete", "O'chirdi"
    RESTORE = "restore", "Tikladi"
    EXPORT = "export", "Eksport qildi"
    REORDER = "reorder", "Tartibini o'zgartirdi"


class MediaType(models.TextChoices):
    IMAGE = "image", "Rasm"
    LOGO = "logo", "Logotip"
    POSTER = "poster", "Poster"
    OTHER = "other", "Boshqa"


class MarqueeRow(models.TextChoices):
    """Which marquee row a partner logo belongs to (§26)."""

    AUTO = "auto", "Avtomatik"
    ROW_1 = "row_1", "1-qator"
    ROW_2 = "row_2", "2-qator"


class BeforeAfterCategory(models.TextChoices):
    POST_CONSTRUCTION = "post-construction", "Remontdan keyin"
    FACADE = "facade", "Fasad"
    MARBLE = "marble", "Marmar"
    FLOOR = "floor", "Pol"
    GENERAL = "general", "Umumiy"


class FaqCategory(models.TextChoices):
    GENERAL = "general", "Umumiy"
    SERVICES = "services", "Xizmatlar"
    OUTSOURCING = "outsourcing", "Outsourcing"
    PRICING = "pricing", "Narx"


class NavigationArea(models.TextChoices):
    HEADER = "header", "Yuqori menyu"
    FOOTER = "footer", "Pastki menyu"


class ServiceLayout(models.TextChoices):
    """
    How a service is told on the public page.

    Editors pick from this fixed list and cannot invent one — which is exactly
    what lets them add a service without being able to break the page's design
    (the frontend renders a component per layout).
    """

    EDITORIAL = "editorial", "Foto va ro'yxat"
    SPLIT = "split", "Ikkiga bo'lingan"
    STICKY = "sticky", "Yopishgan matn"
    STAGES = "stages", "Raqamlangan bosqichlar"
    TRIPTYCH = "triptych", "Uch kadr"
    CHECKLIST = "checklist", "Checklist"
    DARK = "dark", "Qorong'i maydon"


class ServiceBlockType(models.TextChoices):
    TEXT = "text", "Matn"
    FEATURES = "features", "Xususiyatlar"
    IMAGE = "image", "Rasm"
    GALLERY = "gallery", "Galereya"
    BEFORE_AFTER = "before_after", "Oldin / keyin"
    VIDEOS = "videos", "Videolar"
    PROCESS = "process", "Jarayon"
    CTA = "cta", "Chaqiruv"
    FAQ = "faq", "Savol-javob"


class PageSectionType(models.TextChoices):
    HERO = "hero", "Hero"
    TEXT = "text", "Matn"
    STATS = "stats", "Raqamlar"
    SERVICES = "services", "Xizmatlar"
    PARTNERS = "partners", "Hamkorlar"
    PROJECTS = "projects", "Loyihalar"
    VIDEO_LIBRARY = "video_library", "Video kutubxona"
    BEFORE_AFTER = "before_after", "Oldin / keyin"
    PROCESS = "process", "Jarayon"
    FAQ = "faq", "Savol-javob"
    CTA = "cta", "Chaqiruv"
    OUTSOURCING = "outsourcing", "Outsourcing"

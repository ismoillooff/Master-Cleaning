from __future__ import annotations

from django.contrib import admin

from .models import VideoMedia


@admin.register(VideoMedia)
class VideoMediaAdmin(admin.ModelAdmin):
    list_display = ["title_uz", "platform", "external_id", "status", "featured", "order"]
    list_filter = ["platform", "status", "is_enabled", "featured"]
    search_fields = ["title_uz", "title_ru", "external_id"]
    ordering = ["order"]
    # Derived by the parser from the pasted URL — editing them by hand is how a
    # "YouTube" row ends up pointing at an id nobody validated (§32).
    readonly_fields = ["platform", "external_id", "canonical_url"]
    autocomplete_fields = ["poster", "service", "project"]

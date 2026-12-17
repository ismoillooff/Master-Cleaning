from __future__ import annotations

from django.contrib import admin

from .models import SeoEntry


@admin.register(SeoEntry)
class SeoEntryAdmin(admin.ModelAdmin):
    list_display = ["path", "seo_title_uz", "robots_index", "updated_at"]
    list_filter = ["robots_index"]
    search_fields = ["path", "seo_title_uz", "seo_title_ru"]
    ordering = ["path"]
    autocomplete_fields = ["og_image"]

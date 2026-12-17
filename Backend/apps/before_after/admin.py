from __future__ import annotations

from django.contrib import admin

from .models import BeforeAfter


@admin.register(BeforeAfter)
class BeforeAfterAdmin(admin.ModelAdmin):
    list_display = ["title_uz", "category", "status", "is_enabled", "order"]
    list_filter = ["category", "status", "is_enabled"]
    search_fields = ["title_uz", "title_ru"]
    ordering = ["order"]
    autocomplete_fields = ["before_image", "after_image", "service", "project"]

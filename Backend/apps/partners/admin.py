from __future__ import annotations

from django.contrib import admin

from .models import Partner


@admin.register(Partner)
class PartnerAdmin(admin.ModelAdmin):
    list_display = ["name", "row", "status", "is_enabled", "featured", "order"]
    list_filter = ["status", "is_enabled", "featured", "row"]
    search_fields = ["name", "category_uz", "category_ru"]
    ordering = ["order"]
    autocomplete_fields = ["logo"]

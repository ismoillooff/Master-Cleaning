from __future__ import annotations

from django.contrib import admin

from .models import NavigationItem


@admin.register(NavigationItem)
class NavigationItemAdmin(admin.ModelAdmin):
    list_display = ["label_uz", "area", "url", "status", "order"]
    list_filter = ["area", "status", "is_enabled"]
    search_fields = ["label_uz", "label_ru", "url"]
    ordering = ["area", "order"]

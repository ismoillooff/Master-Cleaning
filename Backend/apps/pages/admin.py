from __future__ import annotations

from django.contrib import admin

from .models import Page, PageSection, ProcessStep, Stat


class PageSectionInline(admin.TabularInline):
    model = PageSection
    extra = 0


@admin.register(Page)
class PageAdmin(admin.ModelAdmin):
    list_display = ["title_uz", "slug", "code_key", "status", "is_enabled", "order"]
    list_filter = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru", "slug", "code_key"]
    prepopulated_fields = {"slug": ("title_uz",)}
    inlines = [PageSectionInline]
    autocomplete_fields = ["og_image"]


@admin.register(Stat)
class StatAdmin(admin.ModelAdmin):
    list_display = ["value_uz", "label_uz", "count_to", "suffix", "status", "order"]
    list_filter = ["status", "is_enabled"]
    search_fields = ["value_uz", "label_uz"]
    ordering = ["order"]


@admin.register(ProcessStep)
class ProcessStepAdmin(admin.ModelAdmin):
    list_display = ["number", "title_uz", "status", "order"]
    list_filter = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru"]
    ordering = ["order"]

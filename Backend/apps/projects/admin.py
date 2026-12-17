from __future__ import annotations

from django.contrib import admin

from .models import Project, ProjectMedia


class ProjectMediaInline(admin.TabularInline):
    model = ProjectMedia
    extra = 0
    autocomplete_fields = ["media"]


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["title_uz", "slug", "service", "status", "is_enabled", "featured", "order"]
    list_filter = ["status", "is_enabled", "featured", "service", "object_type"]
    search_fields = ["title_uz", "title_ru", "slug", "location_uz"]
    ordering = ["order"]
    prepopulated_fields = {"slug": ("title_uz",)}
    inlines = [ProjectMediaInline]
    autocomplete_fields = ["main_image", "og_image", "service", "object_type"]

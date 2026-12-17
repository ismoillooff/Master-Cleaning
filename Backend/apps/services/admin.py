from __future__ import annotations

from django.contrib import admin

from .models import ObjectType, Service, ServiceBlock, ServiceImage, ServiceInclusion


class ServiceInclusionInline(admin.TabularInline):
    model = ServiceInclusion
    extra = 0


class ServiceImageInline(admin.TabularInline):
    model = ServiceImage
    extra = 0
    autocomplete_fields = ["media"]


class ServiceBlockInline(admin.TabularInline):
    model = ServiceBlock
    extra = 0


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ["number", "title_uz", "slug", "status", "is_enabled", "featured", "order"]
    list_filter = ["status", "is_enabled", "featured", "layout"]
    search_fields = ["title_uz", "title_ru", "slug", "code_key"]
    ordering = ["order"]
    prepopulated_fields = {"slug": ("title_uz",)}
    inlines = [ServiceInclusionInline, ServiceImageInline, ServiceBlockInline]
    autocomplete_fields = ["main_image", "og_image"]
    filter_horizontal = ["object_types"]


@admin.register(ObjectType)
class ObjectTypeAdmin(admin.ModelAdmin):
    list_display = ["title_uz", "title_ru", "status", "order"]
    list_filter = ["status", "is_enabled"]
    search_fields = ["title_uz", "title_ru"]
    ordering = ["order"]

from __future__ import annotations

from django.contrib import admin

from .models import MediaAsset


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = ["__str__", "media_type", "mime_type", "width", "height", "file_size", "created_at"]
    list_filter = ["media_type", "mime_type"]
    search_fields = ["title", "original_filename", "alt_uz", "alt_ru"]
    readonly_fields = ["checksum", "mime_type", "file_size", "width", "height", "uploaded_by"]
    ordering = ["-created_at"]

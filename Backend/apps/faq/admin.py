from __future__ import annotations

from django.contrib import admin

from .models import Faq


@admin.register(Faq)
class FaqAdmin(admin.ModelAdmin):
    list_display = ["question_uz", "category", "service", "status", "order"]
    list_filter = ["category", "status", "is_enabled", "service"]
    search_fields = ["question_uz", "question_ru", "answer_uz", "answer_ru"]
    ordering = ["order"]

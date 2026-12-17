from __future__ import annotations

from django.contrib import admin

from .models import Lead


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ["created_at", "name", "phone", "service_label", "status", "delivered"]
    list_filter = ["status", "delivered", "locale", "service"]
    search_fields = ["name", "phone", "phone_raw"]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"

    # What the customer sent is the record; only the office's own columns are
    # editable here, exactly as in the API.
    readonly_fields = [
        "name", "phone", "phone_raw", "service", "service_name_snapshot",
        "object_type", "object_type_snapshot", "area", "message", "locale",
        "source_page", "source_section",
        "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
        "ip_address", "delivered", "created_at", "updated_at",
    ]

    def has_add_permission(self, request):
        return False

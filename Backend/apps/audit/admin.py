from __future__ import annotations

from django.contrib import admin

from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["created_at", "actor_label", "action", "entity_type", "summary"]
    list_filter = ["action", "entity_type"]
    search_fields = ["summary", "actor_label", "entity_id"]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"

    # The audit log is a record, not a workspace — read-only even here (§47).
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

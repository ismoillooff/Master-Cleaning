from __future__ import annotations

from django.contrib import admin

from .models import SiteSettings


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = ["company_name", "phone_primary", "email", "updated_at"]
    autocomplete_fields = ["logo", "favicon", "default_og_image", "hero_poster"]

    # Exactly one row exists (§101); an "Add" button here would create a second
    # one that nothing reads.
    def has_add_permission(self, request):
        return not SiteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False

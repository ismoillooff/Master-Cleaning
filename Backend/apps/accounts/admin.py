"""
Django's own admin, kept as an emergency console (§71).

This is NOT the product. The custom panel talks to the REST API; this exists
for the day the panel is broken and someone needs to re-enable an account.
Access follows `is_staff`, which `User.save()` derives from the role — so only
super admins can reach it.
"""

from __future__ import annotations

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.contrib.auth.forms import AdminPasswordChangeForm

from .models import User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    change_password_form = AdminPasswordChangeForm
    ordering = ["full_name"]
    list_display = ["email", "full_name", "role", "is_active", "last_login_at"]
    list_filter = ["role", "is_active"]
    search_fields = ["email", "full_name"]
    readonly_fields = ["last_login", "last_login_at", "created_at", "updated_at"]

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Shaxsiy", {"fields": ("full_name",)}),
        ("Huquqlar", {"fields": ("role", "is_active")}),
        ("Vaqtlar", {"fields": ("last_login", "last_login_at", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "full_name", "role", "password1", "password2"),
            },
        ),
    )

    # is_staff / is_superuser are computed from the role and would be lies as
    # editable fields.
    filter_horizontal = ()

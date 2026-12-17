"""
Server-side authorisation (§7).

Every rule is a rank comparison against the acting user's role, and every write
endpoint carries one of these classes. Hiding a button in the admin panel is a
UX decision; this file is the actual control.

    VIEWER   read-only admin access
    EDITOR   + create and edit drafts, upload media
    ADMIN    + publish, delete/archive, leads, site settings
    SUPER    + users, and everything else

The one rule that is not a simple rank comparison lives here too: an EDITOR may
edit a piece of content but may not set its status to `published`. That is
enforced by `can_publish()` and used by the serializers, so it holds whether
the attempt arrives through the publish action or through a plain PATCH.
"""

from __future__ import annotations

from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import UserRole

# Actions that change what the public site shows, as opposed to what a draft
# says. They need ADMIN even though they are "just" a PATCH.
PUBLISH_ACTIONS = frozenset({"publish", "unpublish", "archive", "restore", "bulk_status"})
DESTRUCTIVE_ACTIONS = frozenset({"destroy", "hard_delete"})


def role_of(user) -> str | None:
    if not user or not user.is_authenticated or not user.is_active:
        return None
    return getattr(user, "role", None)


def has_role(user, minimum: str) -> bool:
    role = role_of(user)
    return role is not None and UserRole.rank(role) >= UserRole.rank(minimum)


def can_publish(user) -> bool:
    """Publishing is an ADMIN act — an EDITOR writes drafts (§7)."""
    return has_role(user, UserRole.ADMIN)


class _RankPermission(BasePermission):
    """
    Base class: one rank per kind of operation.

    Subclasses set the four attributes; nothing else needs overriding, which is
    what keeps the matrix readable in one screen.
    """

    read_role: str = UserRole.VIEWER
    write_role: str = UserRole.EDITOR
    publish_role: str = UserRole.ADMIN
    destroy_role: str = UserRole.ADMIN

    message = "Bu amalni bajarish uchun ruxsatingiz yo'q."

    def required_role(self, request, view) -> str:
        action = getattr(view, "action", None)
        if action in PUBLISH_ACTIONS:
            return self.publish_role
        if action in DESTRUCTIVE_ACTIONS or request.method == "DELETE":
            return self.destroy_role
        if request.method in SAFE_METHODS:
            return self.read_role
        return self.write_role

    def has_permission(self, request, view) -> bool:
        if role_of(request.user) is None:
            return False
        return has_role(request.user, self.required_role(request, view))

    def has_object_permission(self, request, view, obj) -> bool:
        return self.has_permission(request, view)


class ContentPermission(_RankPermission):
    """Services, projects, partners, FAQ, videos, before/after, pages, SEO…"""


class MediaPermission(_RankPermission):
    """
    Media library.

    An editor uploads and edits alt text; removing an asset that public pages
    may be pointing at is an admin decision (§102).
    """

    destroy_role = UserRole.ADMIN


class NavigationPermission(_RankPermission):
    """Navigation changes the shape of the site, so editing it is an admin act."""

    write_role = UserRole.ADMIN


class SiteSettingsPermission(_RankPermission):
    """
    Contact details, social links, default SEO, logo.

    ADMIN rather than SUPER_ADMIN: these are the site's *content* — a phone
    number an office manager must be able to correct — not system
    configuration, which lives in environment variables and is not editable
    through the API at all.
    """

    write_role = UserRole.ADMIN
    destroy_role = UserRole.SUPER_ADMIN


class LeadPermission(_RankPermission):
    """
    Leads are personal data (§109).

    Read included: an editor who can write a headline has no reason to hold a
    list of customers' phone numbers, so the read floor is ADMIN, not VIEWER.
    """

    read_role = UserRole.ADMIN
    write_role = UserRole.ADMIN
    destroy_role = UserRole.ADMIN


class UserManagementPermission(_RankPermission):
    """Accounts and roles: super admin only, reads included."""

    read_role = UserRole.SUPER_ADMIN
    write_role = UserRole.SUPER_ADMIN
    publish_role = UserRole.SUPER_ADMIN
    destroy_role = UserRole.SUPER_ADMIN


class AuditLogPermission(BasePermission):
    """
    Read-only, admin and above.

    The audit log is the record of who did what; an API that could edit it
    would not be one. Writes are refused here regardless of role — entries are
    created by the services that perform the action.
    """

    message = "Audit jurnalini ko'rish uchun administrator huquqi kerak."

    def has_permission(self, request, view) -> bool:
        return request.method in SAFE_METHODS and has_role(request.user, UserRole.ADMIN)


class DashboardPermission(BasePermission):
    """Counts and recent activity — anyone who can see the admin at all."""

    def has_permission(self, request, view) -> bool:
        return request.method in SAFE_METHODS and has_role(request.user, UserRole.VIEWER)


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view) -> bool:
        return has_role(request.user, UserRole.SUPER_ADMIN)


class IsAdminOrAbove(BasePermission):
    def has_permission(self, request, view) -> bool:
        return has_role(request.user, UserRole.ADMIN)


class IsStaffForDocs(BasePermission):
    """Guards /api/schema/ and /api/docs/ in production (§70)."""

    def has_permission(self, request, view) -> bool:
        from django.conf import settings

        if getattr(settings, "API_DOCS_PUBLIC", True):
            return True
        return has_role(request.user, UserRole.VIEWER)

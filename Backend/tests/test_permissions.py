"""
The permission matrix, exercised through the API (§7, §76).

These are the tests that matter most in this suite: every one of them describes
something a real account could try, and a regression in any of them is a
privilege escalation rather than a cosmetic bug.
"""

from __future__ import annotations

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import UserRole
from common.enums import ContentStatus

from .factories import (
    admin_user,
    editor,
    make_partner,
    make_service,
    make_user,
    super_admin,
    viewer,
)


class RoleMatrixTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.service = make_service()
        self.list_url = reverse("admin-service-list")
        self.detail_url = reverse("admin-service-detail", args=[self.service.pk])
        cache.clear()

    def as_(self, user):
        self.client.force_authenticate(user)
        return self.client

    # ── VIEWER ───────────────────────────────────────────────────────────────

    def test_viewer_can_read(self):
        self.assertEqual(self.as_(viewer()).get(self.list_url).status_code, 200)

    def test_viewer_cannot_create(self):
        response = self.as_(viewer()).post(
            self.list_url, {"title_uz": "Yangi", "slug": "yangi"}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_viewer_cannot_update(self):
        response = self.as_(viewer()).patch(self.detail_url, {"title_uz": "O'zgardi"}, format="json")
        self.assertEqual(response.status_code, 403)

    def test_viewer_cannot_delete(self):
        self.assertEqual(self.as_(viewer()).delete(self.detail_url).status_code, 403)

    # ── EDITOR ───────────────────────────────────────────────────────────────

    def test_editor_can_create_a_draft(self):
        response = self.as_(editor()).post(
            self.list_url,
            {"title_uz": "Yangi xizmat", "slug": "yangi-xizmat", "status": ContentStatus.DRAFT},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], ContentStatus.DRAFT)

    def test_editor_cannot_create_something_already_published(self):
        """The PATCH route to publishing has to be closed too (§7)."""
        response = self.as_(editor()).post(
            self.list_url,
            {"title_uz": "Yangi", "slug": "yangi-2", "status": ContentStatus.PUBLISHED},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("status", response.data["error"]["fields"])

    def test_editor_cannot_publish_via_patch(self):
        response = self.as_(editor()).patch(
            self.detail_url, {"status": ContentStatus.PUBLISHED}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.service.refresh_from_db()
        self.assertEqual(self.service.status, ContentStatus.DRAFT)

    def test_editor_cannot_publish_via_action(self):
        response = self.as_(editor()).post(reverse("admin-service-publish", args=[self.service.pk]))
        self.assertEqual(response.status_code, 403)

    def test_editor_cannot_delete(self):
        self.assertEqual(self.as_(editor()).delete(self.detail_url).status_code, 403)

    def test_editor_cannot_read_leads(self):
        """Leads are personal data; writing headlines does not grant access (§109)."""
        self.assertEqual(self.as_(editor()).get(reverse("admin-lead-list")).status_code, 403)

    def test_editor_cannot_manage_users(self):
        self.assertEqual(self.as_(editor()).get(reverse("admin-user-list")).status_code, 403)

    def test_editor_cannot_edit_site_settings(self):
        response = self.as_(editor()).patch(
            reverse("admin-site-settings"), {"company_name": "Boshqa"}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    # ── ADMIN ────────────────────────────────────────────────────────────────

    def test_admin_can_publish(self):
        response = self.as_(admin_user()).post(
            reverse("admin-service-publish", args=[self.service.pk])
        )
        self.assertEqual(response.status_code, 200)
        self.service.refresh_from_db()
        self.assertEqual(self.service.status, ContentStatus.PUBLISHED)
        self.assertIsNotNone(self.service.published_at)

    def test_admin_can_delete(self):
        self.assertEqual(self.as_(admin_user()).delete(self.detail_url).status_code, 204)

    def test_admin_can_read_leads(self):
        self.assertEqual(self.as_(admin_user()).get(reverse("admin-lead-list")).status_code, 200)

    def test_admin_can_edit_site_settings(self):
        response = self.as_(admin_user()).patch(
            reverse("admin-site-settings"), {"company_name": "Clean Master LLC"}, format="json"
        )
        self.assertEqual(response.status_code, 200)

    def test_admin_cannot_manage_users(self):
        self.assertEqual(self.as_(admin_user()).get(reverse("admin-user-list")).status_code, 403)

    # ── SUPER ADMIN ──────────────────────────────────────────────────────────

    def test_super_admin_can_manage_users(self):
        response = self.as_(super_admin()).post(
            reverse("admin-user-list"),
            {
                "email": "yangi@cleanmaster.test",
                "full_name": "Yangi Muharrir",
                "role": UserRole.EDITOR,
                "password": "JudaKuchliParol!2026",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_super_admin_cannot_change_own_role(self):
        """Lock-out protection: the last super admin must stay one."""
        boss = super_admin()
        response = self.as_(boss).patch(
            reverse("admin-user-detail", args=[boss.pk]), {"role": UserRole.VIEWER}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_cannot_deactivate_yourself(self):
        """The reachable lock-out: an admin disabling the account they are on."""
        boss = super_admin()
        response = self.as_(boss).delete(reverse("admin-user-detail", args=[boss.pk]))
        self.assertEqual(response.status_code, 400)
        boss.refresh_from_db()
        self.assertTrue(boss.is_active)

    def test_deleting_a_user_deactivates_rather_than_erases(self):
        """
        Accounts are deactivated, never removed (§47).

        A deleted row would turn every audit entry and `created_by` that
        account ever wrote into an anonymous one.
        """
        boss = super_admin()
        other = make_user(UserRole.ADMIN, email="ikkinchi@cleanmaster.test")
        response = self.as_(boss).delete(reverse("admin-user-detail", args=[other.pk]))
        self.assertEqual(response.status_code, 204)
        other.refresh_from_db()
        self.assertFalse(other.is_active)


class AnonymousAccessTests(TestCase):
    """Nothing under /admin/ is reachable without a session (§13)."""

    def setUp(self):
        self.client = APIClient()
        make_partner()
        cache.clear()

    def test_admin_endpoints_reject_anonymous(self):
        for name in (
            "admin-service-list",
            "admin-partner-list",
            "admin-lead-list",
            "admin-user-list",
            "admin-media-list",
            "admin-audit-log-list",
            "admin-dashboard",
            "admin-site-settings",
        ):
            with self.subTest(endpoint=name):
                self.assertEqual(self.client.get(reverse(name)).status_code, 403)


class AuditLogPermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def test_editor_cannot_read_the_audit_log(self):
        self.client.force_authenticate(editor())
        self.assertEqual(self.client.get(reverse("admin-audit-log-list")).status_code, 403)

    def test_admin_can_read_the_audit_log(self):
        self.client.force_authenticate(admin_user())
        self.assertEqual(self.client.get(reverse("admin-audit-log-list")).status_code, 200)

    def test_audit_log_cannot_be_written_through_the_api(self):
        """An audit log an administrator can edit is not an audit log (§47)."""
        self.client.force_authenticate(super_admin())
        response = self.client.post(
            reverse("admin-audit-log-list"), {"action": "login", "entity_type": "user"}, format="json"
        )
        self.assertIn(response.status_code, (403, 405))

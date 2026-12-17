"""Authentication (§8, §9, §10, §75)."""

from __future__ import annotations

from unittest import mock

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.audit.models import AuditLog
from common.enums import AuditAction

from .factories import PASSWORD, admin_user, editor

# DRF binds THROTTLE_RATES to the throttle class at import time, so
# `override_settings(REST_FRAMEWORK=…)` does not reach it. Patching the class
# dictionary is what actually changes the rate for one test.
low_login_rate = mock.patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"login": "3/hour"})


class LoginTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = editor()
        self.url = reverse("admin-auth-login")
        cache.clear()  # throttle history is stored in the cache

    def test_login_succeeds_and_sets_session_cookie(self):
        response = self.client.post(
            self.url, {"email": self.user.email, "password": PASSWORD}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["email"], self.user.email)
        self.assertIn("cm_session", response.cookies)

    def test_session_cookie_is_httponly(self):
        """The session cookie must be unreachable from JavaScript (§10)."""
        response = self.client.post(
            self.url, {"email": self.user.email, "password": PASSWORD}, format="json"
        )
        self.assertTrue(response.cookies["cm_session"]["httponly"])

    def test_wrong_password_and_unknown_email_give_the_same_answer(self):
        """
        The login form must not be an account-existence oracle (§8).

        Both responses are compared field by field, because a difference in
        wording is exactly as informative as a difference in status code.
        """
        wrong_password = self.client.post(
            self.url, {"email": self.user.email, "password": "notTheRightOne1!"}, format="json"
        )
        unknown_email = self.client.post(
            self.url, {"email": "nobody@cleanmaster.test", "password": PASSWORD}, format="json"
        )
        self.assertEqual(wrong_password.status_code, unknown_email.status_code)
        self.assertEqual(wrong_password.data, unknown_email.data)
        self.assertEqual(wrong_password.data["error"]["message"], "Login yoki parol noto'g'ri.")

    def test_inactive_user_cannot_log_in(self):
        self.user.is_active = False
        self.user.save()
        response = self.client.post(
            self.url, {"email": self.user.email, "password": PASSWORD}, format="json"
        )
        self.assertEqual(response.status_code, 401)

    def test_email_is_case_insensitive(self):
        response = self.client.post(
            self.url, {"email": self.user.email.upper(), "password": PASSWORD}, format="json"
        )
        self.assertEqual(response.status_code, 200)

    def test_successful_login_is_audited(self):
        self.client.post(self.url, {"email": self.user.email, "password": PASSWORD}, format="json")
        self.assertTrue(
            AuditLog.objects.filter(action=AuditAction.LOGIN, user=self.user).exists()
        )

    def test_failed_login_writes_no_audit_row_naming_the_account(self):
        self.client.post(self.url, {"email": self.user.email, "password": "wrong"}, format="json")
        self.assertFalse(AuditLog.objects.filter(action=AuditAction.LOGIN).exists())

    @low_login_rate
    def test_login_is_throttled(self):
        """Brute force has to hit a wall, not just a slow one (§65)."""
        for _ in range(3):
            self.client.post(self.url, {"email": self.user.email, "password": "x"}, format="json")
        response = self.client.post(
            self.url, {"email": self.user.email, "password": "x"}, format="json"
        )
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.data["error"]["code"], "throttled")


class SessionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = admin_user()
        cache.clear()

    def test_me_requires_authentication(self):
        response = self.client.get(reverse("admin-auth-me"))
        self.assertEqual(response.status_code, 403)

    def test_me_returns_permission_flags(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(reverse("admin-auth-me"))
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["permissions"]["can_publish"])
        self.assertFalse(response.data["permissions"]["can_manage_users"])

    def test_logout_clears_the_session(self):
        self.client.login(username=self.user.email, password=PASSWORD)
        self.assertEqual(self.client.post(reverse("admin-auth-logout")).status_code, 200)
        self.assertEqual(self.client.get(reverse("admin-auth-me")).status_code, 403)

    def test_csrf_endpoint_sets_the_cookie(self):
        response = self.client.get(reverse("admin-auth-csrf"))
        self.assertEqual(response.status_code, 200)
        self.assertIn("cm_csrftoken", response.cookies)


class CsrfEnforcementTests(TestCase):
    """
    The cookie-auth tax, and proof that it is actually collected (§67).

    `enforce_csrf_checks=True` makes this client behave like a browser; the
    default test client is exempted, which would hide the whole problem.
    """

    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = admin_user()
        cache.clear()

    def test_unsafe_request_without_csrf_token_is_rejected(self):
        self.client.force_login(self.user)
        response = self.client.patch(
            reverse("admin-site-settings"), {"company_name": "Yangi nom"}, format="json"
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data["error"]["code"], "csrf_failed")

    def test_unsafe_request_with_csrf_token_is_accepted(self):
        self.client.force_login(self.user)
        self.client.get(reverse("admin-auth-csrf"))
        token = self.client.cookies["cm_csrftoken"].value
        response = self.client.patch(
            reverse("admin-site-settings"),
            {"company_name": "Yangi nom"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 200)


class PasswordChangeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = editor()
        self.url = reverse("admin-auth-password")
        cache.clear()

    def test_requires_the_current_password(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            self.url, {"current_password": "wrong", "new_password": "YangiParol!2026"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("current_password", response.data["error"]["fields"])

    def test_rejects_a_weak_new_password(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            self.url, {"current_password": PASSWORD, "new_password": "12345678"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("new_password", response.data["error"]["fields"])

    def test_changes_the_password(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            self.url,
            {"current_password": PASSWORD, "new_password": "YangiKuchliParol!2026"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("YangiKuchliParol!2026"))

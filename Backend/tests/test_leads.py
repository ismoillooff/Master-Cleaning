"""
Lead submission and handling (§41–§46, §78).

The lead endpoint is the only public write on this API and the only place a
stranger's input reaches the database, so it gets the most adversarial tests.
"""

from __future__ import annotations

from unittest import mock

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.audit.models import AuditLog
from apps.leads.models import Lead
from common.enums import AuditAction, ContentStatus, LeadStatus
from common.validators import normalize_phone

from .factories import admin_user, editor, make_service

low_lead_rate = mock.patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"lead": "2/hour"})

VALID = {"name": "Anvar Karimov", "phone": "+998 90 123 45 67"}


class LeadSubmissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse("public-lead-create")
        self.service = make_service(status=ContentStatus.PUBLISHED)
        cache.clear()

    def test_valid_submission_creates_a_lead(self):
        response = self.client.post(self.url, VALID, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["success"])
        self.assertEqual(Lead.objects.count(), 1)

    def test_lead_defaults_to_new(self):
        self.client.post(self.url, VALID, format="json")
        self.assertEqual(Lead.objects.get().status, LeadStatus.NEW)

    def test_phone_is_normalised(self):
        for typed in ("+998 90 123 45 67", "998901234567", "90 123 45 67", "(90) 123-45-67"):
            with self.subTest(typed=typed):
                Lead.objects.all().delete()
                self.client.post(self.url, {**VALID, "phone": typed}, format="json")
                self.assertEqual(Lead.objects.get().phone, "+998901234567")

    def test_raw_phone_is_kept_alongside(self):
        self.client.post(self.url, {**VALID, "phone": "90 123 45 67"}, format="json")
        self.assertEqual(Lead.objects.get().phone_raw, "90 123 45 67")

    def test_invalid_phone_is_rejected(self):
        response = self.client.post(self.url, {**VALID, "phone": "123"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.data["error"]["fields"])
        self.assertEqual(Lead.objects.count(), 0)

    def test_missing_name_is_rejected(self):
        response = self.client.post(self.url, {"phone": VALID["phone"]}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("name", response.data["error"]["fields"])

    def test_one_character_name_is_rejected(self):
        response = self.client.post(self.url, {**VALID, "name": "A"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_service_is_linked_and_snapshotted(self):
        self.client.post(self.url, {**VALID, "service": self.service.slug}, format="json")
        lead = Lead.objects.get()
        self.assertEqual(lead.service, self.service)
        self.assertEqual(lead.service_name_snapshot, self.service.title_uz)

    def test_archiving_a_service_keeps_the_lead_linked(self):
        """
        Soft delete is not deletion: the lead keeps pointing at the service and
        still reports its current title.
        """
        self.client.post(self.url, {**VALID, "service": self.service.slug}, format="json")
        self.service.delete()  # soft
        lead = Lead.objects.get()
        lead.refresh_from_db()
        self.assertIsNotNone(lead.service_id)
        self.assertEqual(lead.service_label, "Test xizmat")

    def test_hard_deleting_a_service_leaves_the_lead_intact(self):
        """
        SET_NULL, not CASCADE — and the snapshot is what still answers "what
        did this customer ask for?" afterwards (§40, §139).
        """
        self.client.post(self.url, {**VALID, "service": self.service.slug}, format="json")
        self.service.hard_delete()

        lead = Lead.objects.get()
        self.assertIsNone(lead.service)
        self.assertEqual(lead.service_label, "Test xizmat")

    def test_draft_service_cannot_be_referenced(self):
        draft = make_service(slug="qoralama", status=ContentStatus.DRAFT)
        response = self.client.post(self.url, {**VALID, "service": draft.slug}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_utm_and_source_are_stored(self):
        self.client.post(
            self.url,
            {
                **VALID,
                "source_page": "/uz/xizmatlar",
                "source_section": "hero",
                "utm_source": "instagram",
                "utm_medium": "cpc",
                "utm_campaign": "bahor",
            },
            format="json",
        )
        lead = Lead.objects.get()
        self.assertEqual(lead.source_page, "/uz/xizmatlar")
        self.assertEqual(lead.source_section, "hero")
        self.assertEqual(lead.utm_source, "instagram")

    def test_client_cannot_set_status_or_notes(self):
        """
        The public serializer lists its fields, so an extra key is ignored
        rather than written (§41).
        """
        self.client.post(
            self.url,
            {**VALID, "status": LeadStatus.COMPLETED, "internal_notes": "hacked", "delivered": True},
            format="json",
        )
        lead = Lead.objects.get()
        self.assertEqual(lead.status, LeadStatus.NEW)
        self.assertEqual(lead.internal_notes, "")
        self.assertFalse(lead.delivered)

    def test_response_leaks_nothing_internal(self):
        response = self.client.post(self.url, VALID, format="json")
        self.assertEqual(set(response.data), {"success", "id", "message"})


class AntiSpamTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse("public-lead-create")
        cache.clear()

    def test_honeypot_submission_is_silently_discarded(self):
        """
        A bot gets a 201 and nothing is stored. Telling it that it was detected
        would teach whoever wrote it to stop filling the field (§42).
        """
        response = self.client.post(self.url, {**VALID, "company": "AcmeBot"}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["success"])
        self.assertEqual(Lead.objects.count(), 0)

    @low_lead_rate
    def test_submissions_are_throttled(self):
        for _ in range(2):
            self.client.post(self.url, VALID, format="json")
        response = self.client.post(self.url, VALID, format="json")
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.data["error"]["code"], "throttled")

    def test_rapid_duplicate_does_not_create_a_second_row(self):
        """A double-clicked button is one enquiry, not two (§44)."""
        first = self.client.post(self.url, VALID, format="json")
        second = self.client.post(self.url, VALID, format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.data["id"], first.data["id"])
        self.assertEqual(Lead.objects.count(), 1)

    def test_a_different_service_is_a_different_enquiry(self):
        """
        The duplicate guard must not swallow a real second enquiry — a customer
        asking about two services is two leads (§44).
        """
        one = make_service(slug="bir", status=ContentStatus.PUBLISHED)
        two = make_service(slug="ikki", title_uz="Ikkinchi", status=ContentStatus.PUBLISHED)
        self.client.post(self.url, {**VALID, "service": one.slug}, format="json")
        self.client.post(self.url, {**VALID, "service": two.slug}, format="json")
        self.assertEqual(Lead.objects.count(), 2)


class LeadPrivacyTests(TestCase):
    """Leads are never reachable from the public API (§12, §109)."""

    def setUp(self):
        self.client = APIClient()
        cache.clear()
        self.client.post(reverse("public-lead-create"), VALID, format="json")

    def test_no_public_read_endpoint(self):
        for method in ("get", "put", "patch", "delete"):
            with self.subTest(method=method):
                response = getattr(self.client, method)(reverse("public-lead-create"))
                self.assertEqual(response.status_code, 405)

    def test_admin_list_does_not_expose_the_ip_address(self):
        self.client.force_authenticate(admin_user())
        response = self.client.get(reverse("admin-lead-list"))
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("ip_address", response.data["results"][0])

    def test_admin_detail_does_not_expose_the_ip_address(self):
        self.client.force_authenticate(admin_user())
        lead = Lead.objects.get()
        response = self.client.get(reverse("admin-lead-detail", args=[lead.pk]))
        self.assertNotIn("ip_address", response.data)

    def test_editor_cannot_see_leads_at_all(self):
        self.client.force_authenticate(editor())
        self.assertEqual(self.client.get(reverse("admin-lead-list")).status_code, 403)


class LeadHandlingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = admin_user()
        self.client.force_authenticate(self.admin)
        cache.clear()
        self.lead = Lead.objects.create(name="Anvar", phone=normalize_phone("901234567"))
        self.detail = reverse("admin-lead-detail", args=[self.lead.pk])

    def test_status_can_be_changed(self):
        response = self.client.patch(self.detail, {"status": LeadStatus.CONTACTED}, format="json")
        self.assertEqual(response.status_code, 200)
        self.lead.refresh_from_db()
        self.assertEqual(self.lead.status, LeadStatus.CONTACTED)

    def test_notes_can_be_added(self):
        response = self.client.patch(
            self.detail, {"internal_notes": "Ertaga qo'ng'iroq"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.lead.refresh_from_db()
        self.assertEqual(self.lead.internal_notes, "Ertaga qo'ng'iroq")

    def test_customer_supplied_fields_are_immutable(self):
        """A lead is a record of what was received (§45)."""
        self.client.patch(self.detail, {"name": "Boshqa ism", "phone": "+998000000000"}, format="json")
        self.lead.refresh_from_db()
        self.assertEqual(self.lead.name, "Anvar")
        self.assertEqual(self.lead.phone, "+998901234567")

    def test_leads_cannot_be_created_through_the_admin_api(self):
        response = self.client.post(reverse("admin-lead-list"), VALID, format="json")
        self.assertEqual(response.status_code, 405)

    def test_delete_is_a_soft_delete(self):
        self.assertEqual(self.client.delete(self.detail).status_code, 204)
        self.assertEqual(Lead.objects.count(), 0)
        self.assertEqual(Lead.all_objects.count(), 1)

    def test_note_text_is_not_written_into_the_audit_log(self):
        """The audit log records that a note changed, never what it said (§98)."""
        secret = "Mijoz juda qimmat deb hisoblaydi"
        self.client.patch(self.detail, {"internal_notes": secret}, format="json")
        entries = AuditLog.objects.filter(entity_type="lead")
        self.assertTrue(entries.exists())
        for entry in entries:
            self.assertNotIn(secret, entry.summary)

    def test_export_is_audited(self):
        response = self.client.get(reverse("admin-lead-export"))
        self.assertEqual(response.status_code, 200)
        body = b"".join(response.streaming_content).decode("utf-8")
        self.assertIn("Anvar", body)
        self.assertTrue(AuditLog.objects.filter(action=AuditAction.EXPORT).exists())

    def test_editor_cannot_export(self):
        self.client.force_authenticate(editor())
        self.assertEqual(self.client.get(reverse("admin-lead-export")).status_code, 403)


class NotificationTests(TestCase):
    """A notification failure must never cost the enquiry (§41, §87)."""

    def setUp(self):
        self.client = APIClient()
        cache.clear()

    @mock.patch("apps.leads.services.urllib.request.urlopen", side_effect=OSError("network down"))
    def test_lead_is_saved_even_when_telegram_is_unreachable(self, urlopen):
        with self.settings(TELEGRAM_BOT_TOKEN="token", TELEGRAM_CHAT_ID="42"):
            response = self.client.post(reverse("public-lead-create"), VALID, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 1)
        self.assertFalse(Lead.objects.get().delivered)

    def test_lead_is_saved_when_telegram_is_not_configured(self):
        with self.settings(TELEGRAM_BOT_TOKEN="", TELEGRAM_CHAT_ID=""):
            response = self.client.post(reverse("public-lead-create"), VALID, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 1)

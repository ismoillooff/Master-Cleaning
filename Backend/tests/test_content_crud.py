"""
CRUD, validation and sanitisation for the editable content types
(§75, §83, §90, §104, §105, §106, §119).
"""

from __future__ import annotations

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.navigation.models import NavigationItem
from apps.partners.models import Partner
from apps.services.models import Service, ServiceBlock, ServiceInclusion
from apps.settings_app.models import SiteSettings
from common.enums import ContentStatus, ServiceBlockType

from .factories import admin_user, editor, make_media, make_service


class ServiceCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.list_url = reverse("admin-service-list")
        cache.clear()

    def test_create_read_update_delete(self):
        created = self.client.post(
            self.list_url,
            {"title_uz": "Fasad tozalash", "title_ru": "Мойка фасадов", "slug": "fasad", "number": "03"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        service_id = created.data["id"]

        detail = reverse("admin-service-detail", args=[service_id])
        self.assertEqual(self.client.get(detail).status_code, 200)

        updated = self.client.patch(detail, {"summary_uz": "Yangi izoh"}, format="json")
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["summary_uz"], "Yangi izoh")

        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.assertEqual(Service.objects.filter(pk=service_id).count(), 0)
        self.assertEqual(Service.all_objects.filter(pk=service_id).count(), 1)

    def test_slug_is_generated_from_the_title_when_omitted(self):
        response = self.client.post(self.list_url, {"title_uz": "Pol tozalash"}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["slug"], "pol-tozalash")

    def test_duplicate_slug_is_rejected(self):
        make_service(slug="fasad")
        response = self.client.post(
            self.list_url, {"title_uz": "Boshqa", "slug": "fasad"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("slug", response.data["error"]["fields"])

    def test_invalid_slug_is_rejected(self):
        for slug in ("Katta Harf", "bo'sh joy", "slash/lar", "juda_pastki_chiziq!"):
            with self.subTest(slug=slug):
                response = self.client.post(
                    self.list_url, {"title_uz": "Test", "slug": slug}, format="json"
                )
                self.assertEqual(response.status_code, 400)

    def test_editing_a_title_does_not_rewrite_a_published_slug(self):
        """A published URL is a promise; renaming it breaks inbound links (§83)."""
        service = make_service(slug="fasad", status=ContentStatus.PUBLISHED)
        self.client.patch(
            reverse("admin-service-detail", args=[service.pk]),
            {"title_uz": "Butunlay boshqa nom"},
            format="json",
        )
        service.refresh_from_db()
        self.assertEqual(service.slug, "fasad")

    def test_attribution_comes_from_the_session_not_the_payload(self):
        """A client that could set `created_by` could forge the trail (§107)."""
        other = editor()
        response = self.client.post(
            self.list_url,
            {"title_uz": "Test", "slug": "attribution", "created_by": str(other.pk)},
            format="json",
        )
        service = Service.objects.get(pk=response.data["id"])
        self.assertNotEqual(service.created_by_id, other.pk)
        self.assertIsNotNone(service.created_by_id)

    def test_html_in_a_description_is_sanitised(self):
        """Whitelist in, everything else stripped (§105, §106)."""
        response = self.client.post(
            self.list_url,
            {
                "title_uz": "Test",
                "slug": "sanitize",
                "description_uz": (
                    "<p>Yaxshi</p><script>alert(1)</script>"
                    '<iframe src="https://evil.example"></iframe>'
                    '<a href="javascript:alert(1)">bos</a>'
                ),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        description = response.data["description_uz"]
        self.assertIn("<p>Yaxshi</p>", description)
        self.assertNotIn("<script", description)
        self.assertNotIn("<iframe", description)
        self.assertNotIn("javascript:", description)

    def test_overlong_title_is_rejected(self):
        response = self.client.post(
            self.list_url, {"title_uz": "x" * 500, "slug": "uzun"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_nested_inclusions_are_created_and_synced(self):
        created = self.client.post(
            self.list_url,
            {
                "title_uz": "Test",
                "slug": "inclusions",
                "inclusions": [
                    {"title_uz": "Birinchi", "order": 0},
                    {"title_uz": "Ikkinchi", "order": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        service = Service.objects.get(pk=created.data["id"])
        self.assertEqual(service.inclusions.count(), 2)

        keep = service.inclusions.order_by("order").first()
        self.client.patch(
            reverse("admin-service-detail", args=[service.pk]),
            {"inclusions": [{"id": str(keep.pk), "title_uz": "Tahrirlangan", "order": 0}]},
            format="json",
        )
        self.assertEqual(service.inclusions.count(), 1)
        self.assertEqual(ServiceInclusion.objects.get(pk=keep.pk).title_uz, "Tahrirlangan")


class ServiceBlockTests(TestCase):
    """`data` is JSON with a schema, not an unvalidated blob (§19, §21)."""

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.service = make_service()
        self.url = reverse("admin-service-block-list")
        cache.clear()

    def test_valid_block_is_accepted(self):
        response = self.client.post(
            self.url,
            {
                "service": str(self.service.pk),
                "block_type": ServiceBlockType.TEXT,
                "data": {"title_uz": "Sarlavha", "body_uz": "Matn"},
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_missing_required_key_is_rejected(self):
        response = self.client.post(
            self.url,
            {"service": str(self.service.pk), "block_type": ServiceBlockType.TEXT, "data": {}},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_unknown_key_is_rejected_not_ignored(self):
        """Silently dropping a field an editor filled in is worse than a 400."""
        response = self.client.post(
            self.url,
            {
                "service": str(self.service.pk),
                "block_type": ServiceBlockType.TEXT,
                "data": {"body_uz": "Matn", "onclick": "alert(1)"},
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(ServiceBlock.objects.count(), 0)

    def test_wrong_type_for_a_key_is_rejected(self):
        response = self.client.post(
            self.url,
            {
                "service": str(self.service.pk),
                "block_type": ServiceBlockType.GALLERY,
                "data": {"media_ids": "not-a-list"},
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_unknown_block_type_is_rejected(self):
        response = self.client.post(
            self.url,
            {"service": str(self.service.pk), "block_type": "arbitrary_html", "data": {}},
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class PartnerCrudTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.list_url = reverse("admin-partner-list")
        self.logo = make_media(name="brand.png")
        cache.clear()

    def test_create_and_update(self):
        created = self.client.post(
            self.list_url, {"name": "Hamkor MChJ", "logo": str(self.logo.pk)}, format="json"
        )
        self.assertEqual(created.status_code, 201)

        updated = self.client.patch(
            reverse("admin-partner-detail", args=[created.data["id"]]),
            {"category_uz": "Biznes markaz"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)

    def test_cannot_publish_a_partner_without_a_logo(self):
        response = self.client.post(
            self.list_url,
            {"name": "Logotipsiz", "status": ContentStatus.PUBLISHED},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("logo", response.data["error"]["fields"])

    def test_logo_scale_is_bounded(self):
        """An unbounded scale lets one experiment break the whole strip (§103)."""
        for scale in (0.1, 12, 100):
            with self.subTest(scale=scale):
                response = self.client.post(
                    self.list_url,
                    {"name": f"Test {scale}", "logo": str(self.logo.pk), "logo_scale": scale},
                    format="json",
                )
                self.assertEqual(response.status_code, 400)

    def test_logo_scale_within_range_is_accepted(self):
        response = self.client.post(
            self.list_url,
            {"name": "Yaxshi", "logo": str(self.logo.pk), "logo_scale": 1.2},
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_logo_box_must_be_a_css_length(self):
        response = self.client.post(
            self.list_url,
            {"name": "Test", "logo": str(self.logo.pk), "logo_max_width": "calc(100% - 3px)"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_website_must_be_http(self):
        response = self.client.post(
            self.list_url,
            {"name": "Test", "logo": str(self.logo.pk), "website": "javascript:alert(1)"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Partner.objects.count(), 0)


class NavigationValidationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.url = reverse("admin-navigation-list")
        cache.clear()

    def test_relative_paths_are_accepted(self):
        for href in ("/xizmatlar", "#aloqa", "/", "https://cleanmaster.uz", "tel:+998901234567"):
            with self.subTest(href=href):
                response = self.client.post(
                    self.url, {"label_uz": "Havola", "url": href}, format="json"
                )
                self.assertEqual(response.status_code, 201)

    def test_dangerous_hrefs_are_rejected(self):
        for href in ("javascript:alert(1)", "  javascript:alert(1)", "data:text/html,<script>", "//evil.example.com"):
            with self.subTest(href=href):
                response = self.client.post(
                    self.url, {"label_uz": "Yomon", "url": href}, format="json"
                )
                self.assertEqual(response.status_code, 400)
        self.assertEqual(NavigationItem.objects.count(), 0)

    def test_nesting_is_limited_to_one_level(self):
        top = self.client.post(self.url, {"label_uz": "Bir", "url": "/bir"}, format="json")
        middle = self.client.post(
            self.url, {"label_uz": "Ikki", "url": "/ikki", "parent": top.data["id"]}, format="json"
        )
        self.assertEqual(middle.status_code, 201)

        deep = self.client.post(
            self.url, {"label_uz": "Uch", "url": "/uch", "parent": middle.data["id"]}, format="json"
        )
        self.assertEqual(deep.status_code, 400)


class SiteSettingsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse("admin-site-settings")
        cache.clear()

    def test_get_creates_the_singleton_on_a_fresh_database(self):
        SiteSettings.objects.all().delete()
        self.client.force_authenticate(admin_user())
        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(SiteSettings.objects.count(), 1)

    def test_patch_updates_and_stays_a_singleton(self):
        self.client.force_authenticate(admin_user())
        response = self.client.patch(self.url, {"company_name": "Clean Master LLC"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(SiteSettings.objects.count(), 1)
        self.assertEqual(SiteSettings.load().company_name, "Clean Master LLC")

    def test_phone_is_normalised_on_save(self):
        self.client.force_authenticate(admin_user())
        self.client.patch(self.url, {"phone_primary": "90 123 45 67"}, format="json")
        self.assertEqual(SiteSettings.load().phone_primary, "+998901234567")

    def test_invalid_social_url_is_rejected(self):
        self.client.force_authenticate(admin_user())
        response = self.client.patch(
            self.url, {"telegram_url": "javascript:alert(1)"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_settings_change_is_audited(self):
        from apps.audit.models import AuditLog

        self.client.force_authenticate(admin_user())
        self.client.patch(self.url, {"company_name": "Yangi nom"}, format="json")
        self.assertTrue(AuditLog.objects.filter(entity_type="site_settings").exists())


class DashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        make_service(status=ContentStatus.PUBLISHED)
        make_service(slug="qoralama", title_uz="Qoralama", status=ContentStatus.DRAFT)
        cache.clear()

    def test_counts_are_reported(self):
        self.client.force_authenticate(admin_user())
        response = self.client.get(reverse("admin-dashboard"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["content"]["services"]["total"], 2)
        self.assertEqual(response.data["content"]["services"]["published"], 1)
        self.assertEqual(response.data["content"]["services"]["draft"], 1)

    def test_editor_dashboard_omits_lead_information(self):
        """A lead count is still information about customers (§109)."""
        self.client.force_authenticate(editor())
        response = self.client.get(reverse("admin-dashboard"))
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("leads", response.data)
        self.assertNotIn("recent_leads", response.data)

    def test_admin_dashboard_includes_leads(self):
        self.client.force_authenticate(admin_user())
        response = self.client.get(reverse("admin-dashboard"))
        self.assertIn("leads", response.data)


class HealthTests(TestCase):
    def test_health_is_public_and_says_nothing_about_the_infrastructure(self):
        response = self.client.get(reverse("health"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_readiness_reports_the_database(self):
        response = self.client.get(reverse("health-ready"))
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["database"])
        self.assertNotIn("NAME", response.content.decode())

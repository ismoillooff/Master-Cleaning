"""
The public API contract (§51–§57, §112, §113).

Two things are being pinned down here: the shape the frontend consumes, and the
guarantee that nothing else is in it.
"""

from __future__ import annotations

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.faq.models import Faq
from apps.navigation.models import NavigationItem
from apps.partners.models import Partner
from apps.services.models import ObjectType, ServiceInclusion
from apps.settings_app.models import SiteSettings
from common.enums import ContentStatus, FaqCategory, NavigationArea

from .factories import make_faq, make_media, make_partner, make_service, make_video


class LocaleTests(TestCase):
    """
    One `title`, resolved server-side (§112).

    The frontend never inspects a language suffix, which is what makes adding a
    third language a data change rather than a component change.
    """

    def setUp(self):
        self.client = APIClient()
        self.service = make_service(
            status=ContentStatus.PUBLISHED, title_uz="Fasad tozalash", title_ru="Мойка фасадов"
        )
        cache.clear()

    def get(self, **params):
        cache.clear()
        return self.client.get(reverse("public-service-list"), params)

    def test_defaults_to_uzbek(self):
        self.assertEqual(self.get().data["results"][0]["title"], "Fasad tozalash")

    def test_lang_query_parameter_selects_russian(self):
        self.assertEqual(self.get(lang="ru").data["results"][0]["title"], "Мойка фасадов")

    def test_accept_language_header_is_honoured(self):
        cache.clear()
        response = self.client.get(
            reverse("public-service-list"), HTTP_ACCEPT_LANGUAGE="ru-RU,ru;q=0.9,en;q=0.8"
        )
        self.assertEqual(response.data["results"][0]["title"], "Мойка фасадов")

    def test_lang_beats_the_header(self):
        cache.clear()
        response = self.client.get(
            reverse("public-service-list"), {"lang": "uz"}, HTTP_ACCEPT_LANGUAGE="ru"
        )
        self.assertEqual(response.data["results"][0]["title"], "Fasad tozalash")

    def test_unknown_language_falls_back_rather_than_erroring(self):
        response = self.get(lang="fr")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"][0]["title"], "Fasad tozalash")

    def test_missing_translation_falls_back_to_uzbek(self):
        """
        A Russian visitor seeing one Uzbek line is a much smaller failure than
        seeing a blank section.
        """
        self.service.title_ru = ""
        self.service.save()
        self.assertEqual(self.get(lang="ru").data["results"][0]["title"], "Fasad tozalash")

    def test_no_language_suffixed_keys_leak_into_public_output(self):
        payload = self.get().data["results"][0]
        self.assertNotIn("title_uz", payload)
        self.assertNotIn("title_ru", payload)


class ServiceShapeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.service = make_service(status=ContentStatus.PUBLISHED)
        ServiceInclusion.objects.create(service=self.service, title_uz="Oynalarni yuvish", order=0)
        ServiceInclusion.objects.create(
            service=self.service, title_uz="O'chirilgan", order=1, is_enabled=False
        )
        self.object_type = ObjectType.objects.create(
            title_uz="Biznes markaz", status=ContentStatus.PUBLISHED
        )
        self.service.object_types.add(self.object_type)
        cache.clear()

    def test_detail_returns_inclusions_and_object_types(self):
        response = self.client.get(reverse("public-service-detail", args=[self.service.slug]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["inclusions"]), 1)
        self.assertEqual(response.data["inclusions"][0]["title"], "Oynalarni yuvish")
        self.assertEqual(len(response.data["object_types"]), 1)

    def test_list_is_lighter_than_detail(self):
        """A services index must not carry every description (§110)."""
        listed = self.client.get(reverse("public-service-list")).data["results"][0]
        self.assertNotIn("description", listed)
        self.assertNotIn("blocks", listed)

    def test_admin_only_fields_are_absent(self):
        payload = self.client.get(
            reverse("public-service-detail", args=[self.service.slug])
        ).data
        for field in ("status", "is_enabled", "created_by", "updated_by", "deleted_at"):
            self.assertNotIn(field, payload)


class MediaUrlTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.asset = make_media(name="cover.png")
        self.asset.alt_uz = "Fasad"
        self.asset.save()
        make_service(status=ContentStatus.PUBLISHED, main_image=self.asset)
        cache.clear()

    def test_media_urls_are_absolute(self):
        """The frontend renders on another origin, so relative paths are useless (§113)."""
        image = self.client.get(reverse("public-service-list")).data["results"][0]["image"]
        self.assertTrue(image["url"].startswith("http://"))

    def test_media_carries_dimensions_alt_and_focal_point(self):
        image = self.client.get(reverse("public-service-list")).data["results"][0]["image"]
        self.assertEqual(image["alt"], "Fasad")
        self.assertIsNotNone(image["width"])
        self.assertIn("focal_x", image)

    def test_no_internal_media_metadata_is_exposed(self):
        image = self.client.get(reverse("public-service-list")).data["results"][0]["image"]
        for field in ("checksum", "file_size", "uploaded_by", "mime_type"):
            self.assertNotIn(field, image)


class PartnerTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def test_logoless_partner_is_not_returned(self):
        """
        A strip whose job is showing logos must not render an empty tile (§53).
        """
        make_partner(status=ContentStatus.PUBLISHED, logo=None)
        response = self.client.get(reverse("public-partner-list"))
        self.assertEqual(len(response.data), 0)

    def test_partner_with_logo_is_returned_with_its_layout_controls(self):
        make_partner(status=ContentStatus.PUBLISHED, logo=make_media(name="p.png"), logo_scale=1.2)
        response = self.client.get(reverse("public-partner-list"))
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["logo_scale"], 1.2)

    def test_admin_fields_are_absent(self):
        make_partner(status=ContentStatus.PUBLISHED, logo=make_media(name="p2.png"))
        payload = self.client.get(reverse("public-partner-list")).data[0]
        for field in ("status", "is_enabled", "deleted_at"):
            self.assertNotIn(field, payload)


class FilteringTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.service = make_service(status=ContentStatus.PUBLISHED)
        make_faq(category=FaqCategory.GENERAL)
        make_faq(question_uz="Narx qancha?", category=FaqCategory.PRICING, service=self.service)
        cache.clear()

    def test_faqs_filter_by_category(self):
        response = self.client.get(reverse("public-faq-list"), {"category": FaqCategory.PRICING})
        self.assertEqual(len(response.data), 1)

    def test_faqs_filter_by_service_slug(self):
        cache.clear()
        response = self.client.get(reverse("public-faq-list"), {"service": self.service.slug})
        self.assertEqual(len(response.data), 1)

    def test_videos_filter_by_platform(self):
        make_video(status=ContentStatus.PUBLISHED)
        cache.clear()
        response = self.client.get(reverse("public-video-list"), {"platform": "instagram"})
        self.assertEqual(response.data["count"], 0)

        cache.clear()
        response = self.client.get(reverse("public-video-list"), {"platform": "youtube"})
        self.assertEqual(response.data["count"], 1)

    def test_services_filter_by_featured(self):
        make_service(slug="tanlangan", title_uz="Tanlangan", status=ContentStatus.PUBLISHED, featured=True)
        cache.clear()
        response = self.client.get(reverse("public-service-list"), {"featured": "true"})
        self.assertEqual(response.data["count"], 1)


class VideoOutputTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        make_video(status=ContentStatus.PUBLISHED)
        cache.clear()

    def test_embed_url_is_a_url_not_markup(self):
        """No iframe HTML crosses the API boundary (§54)."""
        payload = self.client.get(reverse("public-video-list")).data["results"][0]
        self.assertTrue(payload["embed_url"].startswith("https://"))
        self.assertNotIn("<", payload["embed_url"])

    def test_youtube_thumbnail_is_derived(self):
        payload = self.client.get(reverse("public-video-list")).data["results"][0]
        self.assertIn("i.ytimg.com", payload["thumbnail_url"])


class SiteSettingsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        settings_row = SiteSettings.load()
        settings_row.company_name = "Clean Master"
        settings_row.phone_primary = "+998901234567"
        settings_row.address_uz = "Toshkent"
        settings_row.address_ru = "Ташкент"
        settings_row.save()
        cache.clear()

    def test_public_settings_are_localised(self):
        response = self.client.get(reverse("public-site-settings"), {"lang": "ru"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["address"], "Ташкент")

    def test_internal_fields_are_absent(self):
        payload = self.client.get(reverse("public-site-settings")).data
        for field in ("id", "updated_by", "singleton", "created_at", "address_uz", "address_ru"):
            self.assertNotIn(field, payload)


class NavigationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.parent = NavigationItem.objects.create(
            area=NavigationArea.HEADER, label_uz="Xizmatlar", url="/xizmatlar", order=0
        )
        NavigationItem.objects.create(
            area=NavigationArea.HEADER,
            label_uz="Fasad",
            url="/xizmatlar/fasad",
            parent=self.parent,
            order=0,
        )
        NavigationItem.objects.create(
            area=NavigationArea.FOOTER, label_uz="Aloqa", url="/aloqa", order=0
        )
        cache.clear()

    def test_area_filter_returns_a_flat_list(self):
        response = self.client.get(reverse("public-navigation"), {"area": "header"})
        self.assertEqual(len(response.data), 1)
        self.assertEqual(len(response.data[0]["children"]), 1)

    def test_without_a_filter_both_menus_are_grouped(self):
        cache.clear()
        response = self.client.get(reverse("public-navigation"))
        self.assertEqual(set(response.data), {"header", "footer"})
        self.assertEqual(len(response.data["footer"]), 1)

    def test_unpublished_items_are_hidden(self):
        self.parent.status = ContentStatus.DRAFT
        self.parent.save()
        cache.clear()
        response = self.client.get(reverse("public-navigation"), {"area": "header"})
        self.assertEqual(len(response.data), 0)


class PublicWriteProtectionTests(TestCase):
    """The public API is read-only apart from lead submission (§12)."""

    def setUp(self):
        self.client = APIClient()
        self.service = make_service(status=ContentStatus.PUBLISHED)
        Faq.objects.all().delete()
        Partner.objects.all().delete()
        cache.clear()

    def test_public_collections_reject_writes(self):
        cases = [
            (reverse("public-service-list"), "post"),
            (reverse("public-service-detail", args=[self.service.slug]), "patch"),
            (reverse("public-service-detail", args=[self.service.slug]), "delete"),
            (reverse("public-partner-list"), "post"),
            (reverse("public-site-settings"), "post"),
        ]
        for url, method in cases:
            with self.subTest(url=url, method=method):
                response = getattr(self.client, method)(url, {}, format="json")
                self.assertIn(response.status_code, (403, 405))

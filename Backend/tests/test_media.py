"""
Upload validation and media dependency protection (§29, §30, §80, §102).

§80 is explicit that the extension alone must not be trusted, so most of these
tests hand the endpoint a file whose name says one thing and whose bytes say
another.
"""

from __future__ import annotations

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from apps.media_library.models import MediaAsset
from apps.partners.models import Partner
from common.enums import ContentStatus

from .factories import admin_user, editor, make_media, png_bytes, png_upload

SAFE_SVG = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
SCRIPT_SVG = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
ONLOAD_SVG = b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect/></svg>'


class UploadValidationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(editor())
        self.url = reverse("admin-media-list")
        cache.clear()

    def post(self, upload):
        return self.client.post(self.url, {"file": upload}, format="multipart")

    def test_valid_png_is_accepted_and_measured(self):
        response = self.post(png_upload(width=64, height=48))
        self.assertEqual(response.status_code, 201)
        self.assertEqual((response.data["width"], response.data["height"]), (64, 48))
        self.assertEqual(response.data["mime_type"], "image/png")

    def test_a_thumbnail_is_generated_without_touching_the_original(self):
        """§30: derivatives, never a destructive overwrite."""
        response = self.post(png_upload(width=1200, height=900))
        asset = MediaAsset.objects.get(pk=response.data["id"])
        self.assertTrue(asset.thumbnail)
        self.assertEqual((asset.width, asset.height), (1200, 900))

    def test_executable_renamed_to_png_is_rejected(self):
        """The extension says PNG; the bytes say Windows executable (§80)."""
        payload = SimpleUploadedFile("payload.png", b"MZ\x90\x00" + b"\x00" * 200, content_type="image/png")
        response = self.post(payload)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(MediaAsset.objects.count(), 0)

    def test_php_file_is_rejected(self):
        payload = SimpleUploadedFile(
            "shell.php", b"<?php system($_GET['c']); ?>", content_type="image/png"
        )
        self.assertEqual(self.post(payload).status_code, 400)

    def test_unsupported_extension_is_rejected(self):
        payload = SimpleUploadedFile("doc.pdf", png_bytes(), content_type="application/pdf")
        self.assertEqual(self.post(payload).status_code, 400)

    def test_lying_content_type_does_not_help(self):
        """The declared Content-Type is client-supplied, so it is advisory."""
        payload = SimpleUploadedFile("fake.png", b"not an image at all", content_type="image/png")
        self.assertEqual(self.post(payload).status_code, 400)

    def test_empty_file_is_rejected(self):
        payload = SimpleUploadedFile("empty.png", b"", content_type="image/png")
        self.assertEqual(self.post(payload).status_code, 400)

    @override_settings(MEDIA_MAX_UPLOAD_BYTES=1024)
    def test_oversized_file_is_rejected(self):
        response = self.post(png_upload(width=400, height=400))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(MediaAsset.objects.count(), 0)

    @override_settings(MEDIA_MAX_IMAGE_DIMENSION=100)
    def test_oversized_dimensions_are_rejected(self):
        response = self.post(png_upload(width=400, height=400))
        self.assertEqual(response.status_code, 400)

    def test_identical_upload_is_deduplicated(self):
        first = self.post(png_upload(width=32, height=32))
        second = self.post(png_upload(width=32, height=32))
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(MediaAsset.objects.count(), 1)


class SvgSafetyTests(TestCase):
    """
    An <svg> served from our origin runs its script with our origin's
    privileges, so the format is supported and the dangerous shapes are not.
    """

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(editor())
        self.url = reverse("admin-media-list")
        cache.clear()

    def post(self, payload, name="logo.svg"):
        return self.client.post(
            self.url,
            {"file": SimpleUploadedFile(name, payload, content_type="image/svg+xml")},
            format="multipart",
        )

    def test_plain_svg_is_accepted(self):
        self.assertEqual(self.post(SAFE_SVG).status_code, 201)

    def test_svg_with_script_is_rejected(self):
        self.assertEqual(self.post(SCRIPT_SVG).status_code, 400)
        self.assertEqual(MediaAsset.objects.count(), 0)

    def test_svg_with_event_handler_is_rejected(self):
        self.assertEqual(self.post(ONLOAD_SVG).status_code, 400)

    def test_svg_with_javascript_href_is_rejected(self):
        payload = (
            b'<svg xmlns="http://www.w3.org/2000/svg">'
            b'<a href="javascript:alert(1)"><rect/></a></svg>'
        )
        self.assertEqual(self.post(payload).status_code, 400)

    def test_malformed_svg_is_rejected(self):
        self.assertEqual(self.post(b"<svg><unclosed>").status_code, 400)


class MediaDeletionTests(TestCase):
    """Deleting a file that live content points at would break a page (§102)."""

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.asset = make_media(name="logo.png")
        cache.clear()

    def test_unused_asset_can_be_deleted(self):
        response = self.client.delete(reverse("admin-media-detail", args=[self.asset.pk]))
        self.assertEqual(response.status_code, 204)

    def test_asset_in_use_is_refused_with_the_dependency_list(self):
        Partner.objects.create(name="Hamkor", logo=self.asset, status=ContentStatus.PUBLISHED)
        response = self.client.delete(reverse("admin-media-detail", args=[self.asset.pk]))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["error"]["code"], "media_in_use")
        self.assertTrue(response.data["error"]["usages"])
        self.assertEqual(MediaAsset.objects.count(), 1)

    def test_usages_endpoint_reports_where_a_file_appears(self):
        Partner.objects.create(name="Hamkor", logo=self.asset, status=ContentStatus.PUBLISHED)
        response = self.client.get(reverse("admin-media-usages", args=[self.asset.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["count"], 1)

    def test_editor_cannot_delete_media(self):
        self.client.force_authenticate(editor())
        response = self.client.delete(reverse("admin-media-detail", args=[self.asset.pk]))
        self.assertEqual(response.status_code, 403)

    def test_metadata_can_be_patched_as_json(self):
        """
        The panel edits alt text with a JSON PATCH.

        Regression: the viewset used to add JSONParser from a `get_parsers()`
        override keyed on `self.action`, which DRF has not assigned yet at the
        point it calls that method — so the parser was never added and every
        metadata save came back 415 with the file untouched. Both parsers are
        now declared, and DRF picks by Content-Type.
        """
        response = self.client.patch(
            reverse("admin-media-detail", args=[self.asset.pk]),
            {"alt_uz": "Fasad yuvish", "alt_ru": "Мойка фасада", "title": "Fasad"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.asset.refresh_from_db()
        self.assertEqual(self.asset.alt_uz, "Fasad yuvish")
        self.assertEqual(self.asset.alt_ru, "Мойка фасада")
        self.assertEqual(self.asset.title, "Fasad")

    def test_upload_still_accepts_multipart(self):
        """The JSON parser must not displace the one the upload needs."""
        response = self.client.post(
            reverse("admin-media-list"),
            {"file": png_upload(width=32, height=32), "title": "Yangi"},
            format="multipart",
        )
        self.assertEqual(response.status_code, 201, response.data)

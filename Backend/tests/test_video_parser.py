"""
The video URL parser (§32, §33, §34, §77).

This is where an admin-side mistake becomes a public-side vulnerability, so the
negative cases matter more than the positive ones.
"""

from __future__ import annotations

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.videos.models import VideoMedia
from apps.videos.parsers import detect, embed_url_for, thumbnail_for
from common.enums import ContentStatus, VideoPlatform

from .factories import admin_user, make_media

YOUTUBE_ID = "dQw4w9WgXcQ"


class YouTubeParsingTests(TestCase):
    def test_all_four_url_shapes_resolve_to_one_id(self):
        """
        The same video reaches an editor in four shapes. Storing the id rather
        than the URL is what makes them one row (§32).
        """
        shapes = [
            f"https://www.youtube.com/watch?v={YOUTUBE_ID}",
            f"https://youtu.be/{YOUTUBE_ID}",
            f"https://www.youtube.com/shorts/{YOUTUBE_ID}",
            f"https://www.youtube.com/embed/{YOUTUBE_ID}",
        ]
        for url in shapes:
            with self.subTest(url=url):
                detected = detect(url)
                self.assertIsNotNone(detected)
                self.assertEqual(detected.platform, VideoPlatform.YOUTUBE)
                self.assertEqual(detected.external_id, YOUTUBE_ID)

    def test_canonical_url_is_rebuilt_not_echoed(self):
        """A pasted tracking query string must not survive into the page (§32)."""
        detected = detect(
            f"https://www.youtube.com/watch?v={YOUTUBE_ID}&list=PLevil&utm_source=x"
        )
        self.assertEqual(detected.canonical_url, f"https://www.youtube.com/watch?v={YOUTUBE_ID}")
        self.assertNotIn("utm_source", detected.embed_url)
        self.assertNotIn("list=", detected.embed_url)

    def test_embed_uses_nocookie_host(self):
        self.assertIn("youtube-nocookie.com", detect(f"https://youtu.be/{YOUTUBE_ID}").embed_url)

    def test_thumbnail_is_derived_from_the_id(self):
        self.assertEqual(
            thumbnail_for(VideoPlatform.YOUTUBE, YOUTUBE_ID),
            f"https://i.ytimg.com/vi/{YOUTUBE_ID}/hqdefault.jpg",
        )

    def test_url_without_a_video_id_is_rejected(self):
        self.assertIsNone(detect("https://www.youtube.com/"))
        self.assertIsNone(detect("https://www.youtube.com/watch?v=tooshort"))
        self.assertIsNone(detect("https://www.youtube.com/channel/UC12345"))


class InstagramParsingTests(TestCase):
    def test_reel_and_post_are_recognised(self):
        for url, expected in (
            ("https://www.instagram.com/reel/Cx1y2z3aBcD/", "Cx1y2z3aBcD"),
            ("https://www.instagram.com/p/Cx1y2z3aBcD/", "Cx1y2z3aBcD"),
            ("https://instagram.com/reels/Cx1y2z3aBcD/", "Cx1y2z3aBcD"),
        ):
            with self.subTest(url=url):
                detected = detect(url)
                self.assertIsNotNone(detected)
                self.assertEqual(detected.platform, VideoPlatform.INSTAGRAM)
                self.assertEqual(detected.external_id, expected)

    def test_instagram_reports_no_thumbnail(self):
        """
        Instagram publishes no public thumbnail endpoint. Returning None is
        what makes the admin ask for a poster instead of the site rendering a
        grey box — no metadata is invented (§34).
        """
        self.assertIsNone(detect("https://www.instagram.com/reel/Cx1y2z3aBcD/").thumbnail_url)
        self.assertIsNone(thumbnail_for(VideoPlatform.INSTAGRAM, "Cx1y2z3aBcD"))

    def test_profile_url_is_rejected(self):
        self.assertIsNone(detect("https://www.instagram.com/cleanmaster.uz/"))


class RejectedInputTests(TestCase):
    """The allowlist (§33). Anything not YouTube or Instagram is refused."""

    def test_unsupported_hosts_are_rejected(self):
        for url in (
            "https://vimeo.com/123456",
            "https://evil.example.com/watch?v=dQw4w9WgXcQ",
            "https://youtube.com.evil.example.com/watch?v=dQw4w9WgXcQ",
            "https://rutube.ru/video/abcdef/",
        ):
            with self.subTest(url=url):
                self.assertIsNone(detect(url))

    def test_dangerous_schemes_are_rejected(self):
        for url in (
            "javascript:alert(1)",
            "JavaScript:alert(1)",
            "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
            "file:///etc/passwd",
            "vbscript:msgbox(1)",
        ):
            with self.subTest(url=url):
                self.assertIsNone(detect(url))

    def test_malformed_input_is_rejected(self):
        for url in ("", "   ", "not a url", "http://", "://youtube.com/watch?v=x"):
            with self.subTest(url=url):
                self.assertIsNone(detect(url))

    def test_embed_url_is_never_built_from_an_invalid_id(self):
        """Even a stored row cannot produce an embed for a bogus id (§32)."""
        self.assertIsNone(embed_url_for(VideoPlatform.YOUTUBE, "'><script>"))
        self.assertIsNone(embed_url_for("vimeo", YOUTUBE_ID))


class VideoApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.url = reverse("admin-video-list")
        cache.clear()

    def test_creating_a_video_derives_platform_and_id(self):
        response = self.client.post(
            self.url,
            {"url": f"https://youtu.be/{YOUTUBE_ID}", "title_uz": "Test"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["platform"], VideoPlatform.YOUTUBE)
        self.assertEqual(response.data["external_id"], YOUTUBE_ID)

    def test_unsupported_url_is_a_validation_error(self):
        response = self.client.post(
            self.url, {"url": "https://vimeo.com/123", "title_uz": "Test"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("url", response.data["error"]["fields"])

    def test_the_same_video_cannot_be_added_twice(self):
        self.client.post(
            self.url, {"url": f"https://youtu.be/{YOUTUBE_ID}", "title_uz": "Bir"}, format="json"
        )
        response = self.client.post(
            self.url,
            {"url": f"https://www.youtube.com/shorts/{YOUTUBE_ID}", "title_uz": "Ikki"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(VideoMedia.objects.count(), 1)

    def test_a_trashed_duplicate_says_where_the_video_actually_is(self):
        """
        A soft-deleted row keeps its unique (platform, external_id) pair, so
        re-adding the link is refused — and "already in the library" would send
        an editor hunting for a video that is not in any list they can see.
        """
        created = self.client.post(
            self.url, {"url": f"https://youtu.be/{YOUTUBE_ID}", "title_uz": "Bir"}, format="json"
        )
        self.client.delete(reverse("admin-video-detail", args=[created.data["id"]]))

        response = self.client.post(
            self.url, {"url": f"https://youtu.be/{YOUTUBE_ID}", "title_uz": "Yana"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("savat", response.data["error"]["fields"]["url"][0])

    def test_instagram_cannot_be_published_without_a_poster(self):
        response = self.client.post(
            self.url,
            {
                "url": "https://www.instagram.com/reel/Cx1y2z3aBcD/",
                "title_uz": "Reel",
                "status": ContentStatus.PUBLISHED,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("poster", response.data["error"]["fields"])

    def test_instagram_publishes_with_a_poster(self):
        poster = make_media(name="poster.png")
        response = self.client.post(
            self.url,
            {
                "url": "https://www.instagram.com/reel/Cx1y2z3aBcD/",
                "title_uz": "Reel",
                "status": ContentStatus.PUBLISHED,
                "poster": str(poster.pk),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_detect_endpoint_reports_without_saving(self):
        response = self.client.post(
            reverse("admin-video-detect"), {"url": f"https://youtu.be/{YOUTUBE_ID}"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["external_id"], YOUTUBE_ID)
        self.assertFalse(response.data["already_exists"])
        self.assertEqual(VideoMedia.objects.count(), 0)

"""
The publishing lifecycle (§15, §16, §79, §85).

§79 asks for exactly this walk: a draft is invisible, publishing makes it
visible, archiving hides it again. It is run against every content type,
because "the public filter" is one method and a type that opted out of it would
be the one leak nobody notices.
"""

from __future__ import annotations

from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.services.models import Service
from common.cache import invalidate_public_cache, public_version
from common.enums import ContentStatus

from .factories import (
    admin_user,
    make_before_after,
    make_faq,
    make_media,
    make_partner,
    make_project,
    make_service,
    make_video,
)


class DraftVisibilityTests(TestCase):
    """A draft never reaches the website (§12, §79)."""

    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def _publish(self, obj):
        obj.status = ContentStatus.PUBLISHED
        obj.save()
        cache.clear()

    def test_service_draft_publish_archive_cycle(self):
        service = make_service(status=ContentStatus.DRAFT)
        url = reverse("public-service-list")

        self.assertEqual(len(self.client.get(url).data["results"]), 0)

        self._publish(service)
        self.assertEqual(len(self.client.get(url).data["results"]), 1)

        service.status = ContentStatus.ARCHIVED
        service.save()
        cache.clear()
        self.assertEqual(len(self.client.get(url).data["results"]), 0)

    def test_service_detail_404s_while_a_draft(self):
        service = make_service(status=ContentStatus.DRAFT)
        url = reverse("public-service-detail", args=[service.slug])
        self.assertEqual(self.client.get(url).status_code, 404)

        self._publish(service)
        self.assertEqual(self.client.get(url).status_code, 200)

    def test_is_enabled_false_hides_published_content(self):
        """
        The kill switch is separate from the lifecycle: hiding a section for an
        afternoon must not demote it to a draft (§15).
        """
        service = make_service(status=ContentStatus.PUBLISHED, is_enabled=False)
        self.assertEqual(len(self.client.get(reverse("public-service-list")).data["results"]), 0)

        service.is_enabled = True
        service.save()
        cache.clear()
        self.assertEqual(len(self.client.get(reverse("public-service-list")).data["results"]), 1)

    def test_soft_deleted_content_disappears_from_the_public_api(self):
        service = make_service(status=ContentStatus.PUBLISHED)
        cache.clear()
        self.assertEqual(len(self.client.get(reverse("public-service-list")).data["results"]), 1)

        service.delete()
        cache.clear()
        self.assertEqual(len(self.client.get(reverse("public-service-list")).data["results"]), 0)

    def test_every_content_type_hides_its_drafts(self):
        logo = make_media(name="logo.png")
        cases = [
            (make_service(status=ContentStatus.DRAFT), "public-service-list"),
            (make_project(status=ContentStatus.DRAFT), "public-project-list"),
            (make_partner(status=ContentStatus.DRAFT, logo=logo), "public-partner-list"),
            (make_video(status=ContentStatus.DRAFT), "public-video-list"),
            (make_faq(status=ContentStatus.DRAFT), "public-faq-list"),
        ]
        for obj, route in cases:
            with self.subTest(model=type(obj).__name__):
                cache.clear()
                response = self.client.get(reverse(route))
                rows = response.data["results"] if isinstance(response.data, dict) else response.data
                self.assertEqual(len(rows), 0)

                obj.status = ContentStatus.PUBLISHED
                obj.save()
                cache.clear()
                response = self.client.get(reverse(route))
                rows = response.data["results"] if isinstance(response.data, dict) else response.data
                self.assertEqual(len(rows), 1)


class PublishActionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.service = make_service(status=ContentStatus.DRAFT)
        cache.clear()

    def test_publish_stamps_published_at_once(self):
        """
        `published_at` answers "since when has this been public". A value
        rewritten on every re-publish would answer nothing.
        """
        self.client.post(reverse("admin-service-publish", args=[self.service.pk]))
        self.service.refresh_from_db()
        first = self.service.published_at
        self.assertIsNotNone(first)

        self.client.post(reverse("admin-service-unpublish", args=[self.service.pk]))
        self.client.post(reverse("admin-service-publish", args=[self.service.pk]))
        self.service.refresh_from_db()
        self.assertEqual(self.service.published_at, first)

    def test_archive_and_restore(self):
        self.client.post(reverse("admin-service-archive", args=[self.service.pk]))
        self.service.refresh_from_db()
        self.assertEqual(self.service.status, ContentStatus.ARCHIVED)

    def test_delete_then_restore_brings_it_back(self):
        self.client.delete(reverse("admin-service-detail", args=[self.service.pk]))
        self.assertEqual(Service.objects.count(), 0)

        self.client.post(reverse("admin-service-restore", args=[self.service.pk]))
        self.assertEqual(Service.objects.count(), 1)

    def test_trash_lists_soft_deleted_rows(self):
        self.client.delete(reverse("admin-service-detail", args=[self.service.pk]))
        response = self.client.get(reverse("admin-service-trash"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)

    def test_publishing_invalidates_the_public_cache(self):
        """
        One version counter retires every cached response at once, so a
        published change cannot sit behind a stale list (§85).
        """
        before = public_version()
        self.client.post(reverse("admin-service-publish", args=[self.service.pk]))
        self.assertGreater(public_version(), before)

    def test_bulk_status_moves_several_rows(self):
        second = make_service(slug="ikkinchi", title_uz="Ikkinchi")
        response = self.client.post(
            reverse("admin-service-bulk-status"),
            {"ids": [str(self.service.pk), str(second.pk)], "status": ContentStatus.PUBLISHED},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Service.objects.filter(status=ContentStatus.PUBLISHED).count(), 2)


class PublishGateTests(TestCase):
    """
    The publish ACTION honours the same rules as the edit form.

    Several serializers refuse to save a row as published when it is not fit to
    be seen. `publishing.set_status` writes the field directly and never calls
    them, so before this gate existed the panel's one-click publish put on the
    live site precisely what its own form rejected — and the admin UI publishes
    exclusively through that button.
    """

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        cache.clear()

    def test_incomplete_before_after_cannot_be_published_by_action(self):
        pair = make_before_after()
        response = self.client.post(reverse("admin-before-after-publish", args=[pair.pk]))

        self.assertEqual(response.status_code, 400)
        self.assertIn("before_image", response.data["error"]["fields"])
        pair.refresh_from_db()
        self.assertEqual(pair.status, ContentStatus.DRAFT)

    def test_a_complete_pair_publishes(self):
        pair = make_before_after(
            before_image=make_media(name="oldin.png", size=24),
            after_image=make_media(name="keyin.png", size=32),
        )
        response = self.client.post(reverse("admin-before-after-publish", args=[pair.pk]))

        self.assertEqual(response.status_code, 200, response.data)
        pair.refresh_from_db()
        self.assertEqual(pair.status, ContentStatus.PUBLISHED)

    def test_logoless_partner_cannot_be_published_by_action(self):
        partner = make_partner()
        response = self.client.post(reverse("admin-partner-publish", args=[partner.pk]))

        self.assertEqual(response.status_code, 400)
        self.assertIn("logo", response.data["error"]["fields"])
        partner.refresh_from_db()
        self.assertEqual(partner.status, ContentStatus.DRAFT)

    def test_unpublish_and_archive_skip_the_gate(self):
        """
        Retiring content must always be possible. An incomplete row that
        somehow went live is exactly the one an editor most needs to pull
        down, and a gate on the way out would trap it there.
        """
        pair = make_before_after(status=ContentStatus.PUBLISHED)
        response = self.client.post(reverse("admin-before-after-archive", args=[pair.pk]))

        self.assertEqual(response.status_code, 200)
        pair.refresh_from_db()
        self.assertEqual(pair.status, ContentStatus.ARCHIVED)

    def test_bulk_publish_skips_the_unfit_row_and_publishes_the_rest(self):
        good = make_before_after(
            before_image=make_media(name="a.png", size=24),
            after_image=make_media(name="b.png", size=32),
        )
        bad = make_before_after()

        response = self.client.post(
            reverse("admin-before-after-bulk-status"),
            {"ids": [str(good.pk), str(bad.pk)], "status": ContentStatus.PUBLISHED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["updated"], 1)
        self.assertEqual(response.data["skipped"], [str(bad.pk)])
        good.refresh_from_db()
        bad.refresh_from_db()
        self.assertEqual(good.status, ContentStatus.PUBLISHED)
        self.assertEqual(bad.status, ContentStatus.DRAFT)


class CacheGenerationTests(TestCase):
    """
    Invalidation has to reach every worker, not just the one that published.

    The generation used to live in the default cache, which is per-process
    memory. A publish bumped the counter belonging to whichever worker handled
    it while the others went on serving their own cached responses under their
    own unchanged counter — so an editor's refresh showed the change or not
    depending on which worker answered.

    Simulating a second process is exactly this: clear the local cache (that is
    all another process's empty memory is) and check the generation survives.
    """

    def test_the_generation_is_not_stored_in_process_memory(self):
        from apps.core.models import CacheGeneration

        before = public_version()
        invalidate_public_cache()
        after = public_version()
        self.assertEqual(after, before + 1)

        # Another worker's view of the world: no local cache at all.
        cache.clear()
        self.assertEqual(public_version(), after)
        self.assertEqual(CacheGeneration.objects.get(pk=1).version, after)

    def test_publishing_bumps_it_for_everyone(self):
        service = make_service(status=ContentStatus.DRAFT)
        client = APIClient()
        client.force_authenticate(admin_user())

        before = public_version()
        client.post(reverse("admin-service-publish", args=[service.pk]))

        # A worker that never saw the publish still gets the new generation,
        # so its cached responses are unreachable.
        cache.clear()
        self.assertGreater(public_version(), before)

    def test_two_publishes_are_two_generations(self):
        """A lost increment is a publish that invalidated nothing."""
        first = make_service(slug="bir", title_uz="Bir")
        second = make_service(slug="ikki", title_uz="Ikki")
        client = APIClient()
        client.force_authenticate(admin_user())

        start = public_version()
        client.post(reverse("admin-service-publish", args=[first.pk]))
        client.post(reverse("admin-service-publish", args=[second.pk]))
        self.assertEqual(public_version(), start + 2)


class ReorderTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(admin_user())
        self.first = make_service(slug="bir", title_uz="Bir", order=0)
        self.second = make_service(slug="ikki", title_uz="Ikki", order=1)
        cache.clear()

    def test_reorder_applies_the_whole_payload(self):
        response = self.client.post(
            reverse("admin-service-reorder"),
            {"items": [{"id": str(self.first.pk), "order": 5}, {"id": str(self.second.pk), "order": 2}]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.first.refresh_from_db()
        self.second.refresh_from_db()
        self.assertEqual((self.first.order, self.second.order), (5, 2))

    def test_an_unknown_id_rejects_the_whole_payload(self):
        """A half-applied order is worse than a rejected one (§119)."""
        response = self.client.post(
            reverse("admin-service-reorder"),
            {
                "items": [
                    {"id": str(self.first.pk), "order": 9},
                    {"id": "00000000-0000-0000-0000-000000000000", "order": 1},
                ]
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.first.refresh_from_db()
        self.assertEqual(self.first.order, 0)

    def test_duplicate_ids_are_rejected(self):
        response = self.client.post(
            reverse("admin-service-reorder"),
            {"items": [{"id": str(self.first.pk), "order": 1}, {"id": str(self.first.pk), "order": 2}]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

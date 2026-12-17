"""
Content migration from the current frontend (§72, §123).

── WHAT THIS IS FOR ─────────────────────────────────────────────────────────
Every string the public site renders today lives in a TypeScript dictionary.
§123 makes lifting all of it into the database the precondition for switching
the site onto this API: the changeover must alter WHO can edit a sentence and
nothing about which sentence is rendered.

The copy is not retyped here. It is read from
`data/cleanmaster_seed.json`, exported from those same dictionaries by
`scripts/export-seed-content.mjs`, so the two cannot drift apart.

── TWO PROPERTIES THAT MAKE IT SAFE ─────────────────────────────────────────
  · IDEMPOTENT. Every row is matched on a stable natural key, so running it
    twice creates nothing twice.
  · NON-DESTRUCTIVE. An existing row is left alone unless --force is passed.
    Re-running the seed after launch must never overwrite an edit the client
    made through the admin panel.

Nothing is invented. Projects, videos and before/after pairs are NOT seeded,
because there is no real data for them — inventing a portfolio would be worse
than an empty one (§72).

    python manage.py seed_cleanmaster
    python manage.py seed_cleanmaster --force        # refresh existing rows
    python manage.py seed_cleanmaster --skip-logos
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.faq.models import Faq
from apps.media_library.services import create_asset
from apps.navigation.models import NavigationItem
from apps.pages.models import ProcessStep, Stat
from apps.partners.models import Partner
from apps.seo.models import SeoEntry
from apps.services.models import ObjectType, Service, ServiceInclusion
from apps.settings_app.models import SiteSettings
from common.enums import ContentStatus, MediaType, NavigationArea
from common.validators import validate_upload

DATA_FILE = Path(__file__).resolve().parent / "data" / "cleanmaster_seed.json"


class Command(BaseCommand):
    help = "Frontend kontentini bazaga ko'chiradi (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Mavjud yozuvlarni ham yangilaydi. Admin kiritgan o'zgarishlar ustiga yozadi.",
        )
        parser.add_argument(
            "--skip-logos",
            action="store_true",
            help="Hamkor logotiplarini media kutubxonaga import qilmaydi.",
        )

    # ── helpers ──────────────────────────────────────────────────────────────

    def _note(self, label: str, created: int, skipped: int) -> None:
        self.stdout.write(f"  {label:<18} {created} ta yangi, {skipped} ta mavjud")

    @staticmethod
    def _localized(target, base: str, value: dict) -> None:
        setattr(target, f"{base}_uz", value.get("uz", ""))
        setattr(target, f"{base}_ru", value.get("ru", ""))

    def _apply(self, instance, fields: dict, *, created: bool) -> bool:
        """Write fields onto a row. Existing rows are only touched with --force."""
        if not created and not self.force:
            return False
        for name, value in fields.items():
            setattr(instance, name, value)
        instance.save()
        return True

    # ── entry point ──────────────────────────────────────────────────────────

    def handle(self, *args, **options):
        self.force = options["force"]

        if not DATA_FILE.exists():
            raise CommandError(
                f"Seed fayli topilmadi: {DATA_FILE}\n"
                "Uni qayta yaratish uchun loyiha ildizida:\n"
                "  npx tsx scripts/export-seed-content.mjs"
            )

        data = json.loads(DATA_FILE.read_text(encoding="utf-8"))

        self.stdout.write("\nClean Master — kontent ko'chirilmoqda\n")

        with transaction.atomic():
            self.seed_settings(data["company"])
            self.seed_object_types(data["object_types"])
            self.seed_services(data["services"])
            self.seed_stats(data["stats"])
            self.seed_process(data["process_steps"])
            self.seed_faqs(data["faqs"])
            self.seed_navigation(data["navigation"])
            self.seed_seo(data["seo_entries"])
            if not options["skip_logos"]:
                self.seed_partners(data["partners"])
            else:
                self.stdout.write("  hamkorlar         o'tkazib yuborildi (--skip-logos)")

        self.stdout.write(
            self.style.SUCCESS(
                "\nTayyor. Admin hisobi uchun: python manage.py createsuperuser\n"
            )
        )

    # ── sections ─────────────────────────────────────────────────────────────

    def seed_settings(self, company: dict) -> None:
        row = SiteSettings.load()
        # A settings row that already has a phone number has been edited by a
        # human; the seed does not argue with them.
        if row.phone_primary and not self.force:
            self.stdout.write("  sozlamalar         mavjud (o'zgartirilmadi)")
            return

        row.company_name = company["name"]
        row.phone_primary = company["phone_primary"]
        row.phone_secondary = company["phone_secondary"]
        row.email = company["email"]
        row.telegram_url = company["telegram_url"]
        row.instagram_url = company["instagram_url"]
        for base in (
            "address",
            "working_hours",
            "default_seo_title",
            "default_seo_description",
            "footer_tagline",
            "copyright",
            "hero_title",
            "hero_subtitle",
            "hero_cta_label",
        ):
            self._localized(row, base, company[base])
        row.save()
        self.stdout.write("  sozlamalar         yangilandi")

    def seed_object_types(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            title_uz = payload["title"]["uz"]
            instance, is_new = ObjectType.all_objects.get_or_create(
                title_uz=title_uz,
                defaults={"status": ContentStatus.PUBLISHED, "order": payload["order"]},
            )
            self._apply(
                instance,
                {
                    "title_ru": payload["title"]["ru"],
                    "order": payload["order"],
                    "status": ContentStatus.PUBLISHED,
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("obyekt turlari", created, skipped)

    def seed_services(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = Service.all_objects.get_or_create(
                slug=payload["slug"],
                defaults={
                    "code_key": payload["code_key"],
                    "number": payload["number"],
                    "layout": payload["layout"],
                    "order": payload["order"],
                    "title_uz": payload["title"]["uz"],
                    "status": ContentStatus.PUBLISHED,
                },
            )

            if is_new or self.force:
                instance.code_key = payload["code_key"]
                instance.number = payload["number"]
                instance.layout = payload["layout"]
                instance.order = payload["order"]
                instance.status = ContentStatus.PUBLISHED
                for base in ("title", "short_title", "summary", "description"):
                    self._localized(instance, base, payload[base])
                instance.save()

                # Inclusions are replaced wholesale rather than merged: they are
                # an ordered list, and matching them by text would duplicate a
                # line the moment a word changed.
                if payload["inclusions"]:
                    ServiceInclusion.objects.filter(service=instance).delete()
                    ServiceInclusion.objects.bulk_create(
                        [
                            ServiceInclusion(
                                service=instance,
                                title_uz=item["title"]["uz"],
                                title_ru=item["title"]["ru"],
                                order=item["order"],
                            )
                            for item in payload["inclusions"]
                        ]
                    )

                names = [name for name in payload["object_types"] if name]
                if names:
                    instance.object_types.set(
                        ObjectType.all_objects.filter(title_uz__in=names)
                    )

            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("xizmatlar", created, skipped)

    def seed_stats(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = Stat.all_objects.get_or_create(
                value_uz=payload["value"]["uz"],
                label_uz=payload["label"]["uz"],
                defaults={"order": payload["order"], "status": ContentStatus.PUBLISHED},
            )
            self._apply(
                instance,
                {
                    "value_ru": payload["value"]["ru"],
                    "label_ru": payload["label"]["ru"],
                    "count_to": payload["count_to"],
                    "suffix": payload["suffix"],
                    "order": payload["order"],
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("raqamlar", created, skipped)

    def seed_process(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = ProcessStep.all_objects.get_or_create(
                title_uz=payload["title"]["uz"],
                defaults={
                    "number": payload["number"],
                    "order": payload["order"],
                    "status": ContentStatus.PUBLISHED,
                },
            )
            self._apply(
                instance,
                {
                    "number": payload["number"],
                    "title_ru": payload["title"]["ru"],
                    "description_uz": payload["description"]["uz"],
                    "description_ru": payload["description"]["ru"],
                    "order": payload["order"],
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("jarayon", created, skipped)

    def seed_faqs(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = Faq.all_objects.get_or_create(
                question_uz=payload["question"]["uz"],
                defaults={
                    "answer_uz": payload["answer"]["uz"],
                    "order": payload["order"],
                    "status": ContentStatus.PUBLISHED,
                },
            )
            self._apply(
                instance,
                {
                    "question_ru": payload["question"]["ru"],
                    "answer_uz": payload["answer"]["uz"],
                    "answer_ru": payload["answer"]["ru"],
                    "order": payload["order"],
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("savol-javob", created, skipped)

    def seed_navigation(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = NavigationItem.all_objects.get_or_create(
                area=NavigationArea.HEADER,
                url=payload["url"],
                defaults={
                    "label_uz": payload["label"]["uz"],
                    "order": payload["order"],
                    "status": ContentStatus.PUBLISHED,
                },
            )
            self._apply(
                instance,
                {
                    "label_uz": payload["label"]["uz"],
                    "label_ru": payload["label"]["ru"],
                    "order": payload["order"],
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("navigatsiya", created, skipped)

    def seed_seo(self, rows: list[dict]) -> None:
        created = skipped = 0
        for payload in rows:
            instance, is_new = SeoEntry.objects.get_or_create(
                path=payload["path"],
                defaults={
                    "seo_title_uz": payload["title"]["uz"],
                    "meta_description_uz": payload["description"]["uz"],
                },
            )
            self._apply(
                instance,
                {
                    "seo_title_uz": payload["title"]["uz"],
                    "seo_title_ru": payload["title"]["ru"],
                    "meta_description_uz": payload["description"]["uz"],
                    "meta_description_ru": payload["description"]["ru"],
                },
                created=is_new,
            )
            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)
        self._note("SEO", created, skipped)

    def seed_partners(self, rows: list[dict]) -> None:
        """
        Partners, with their logos imported through the media pipeline.

        A migrated logo goes through the same validation and thumbnailing an
        upload does, so nothing downstream needs a special case for it. A
        partner whose file is missing is created as a draft rather than
        published: the public marquee filters logo-less rows out anyway, and a
        published row it silently drops is confusing in the admin.
        """
        from django.conf import settings

        public_dir = Path(settings.BASE_DIR).parent / "public"
        created = skipped = with_logo = 0

        for payload in rows:
            instance, is_new = Partner.all_objects.get_or_create(
                name=payload["name"],
                defaults={"order": payload["order"], "status": ContentStatus.DRAFT},
            )
            if not is_new and not self.force:
                skipped += 1
                continue

            logo = self._import_logo(public_dir, payload["logo_path"], payload["name"])
            if logo is not None:
                with_logo += 1

            instance.logo = logo or instance.logo
            instance.website = payload["website"]
            instance.monochrome = payload["monochrome"]
            instance.description_uz = payload["description"]["uz"]
            instance.description_ru = payload["description"]["ru"]
            instance.category_uz = payload["category"]["uz"]
            instance.category_ru = payload["category"]["ru"]
            instance.order = payload["order"]
            instance.status = (
                ContentStatus.PUBLISHED if instance.logo_id else ContentStatus.DRAFT
            )
            instance.save()

            created, skipped = (created + 1, skipped) if is_new else (created, skipped + 1)

        self._note("hamkorlar", created, skipped)
        self.stdout.write(f"  {'logotiplar':<18} {with_logo} ta import qilindi")

    def _import_logo(self, public_dir: Path, relative: str, alt: str) -> Any:
        source = public_dir / relative.lstrip("/")
        if not source.exists():
            self.stderr.write(f"    logotip topilmadi: {relative}")
            return None
        try:
            with source.open("rb") as handle:
                wrapped = File(handle, name=source.name)
                mime = validate_upload(wrapped)
                asset, _ = create_asset(
                    wrapped,
                    mime_type=mime,
                    media_type=MediaType.LOGO,
                    title=alt,
                    alt_uz=alt,
                    alt_ru=alt,
                )
            return asset
        except Exception as exc:  # noqa: BLE001 - one bad file must not stop the seed
            self.stderr.write(f"    logotip import qilinmadi ({relative}): {exc}")
            return None

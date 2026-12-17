"""
Media library audit (§128, §139).

Answers two questions an operator eventually asks: which uploads is nothing
pointing at, and is any published content pointing at a file that has been
deleted. Reports only — it never removes anything, because "unused" today can
be "about to be used" tomorrow.

    python manage.py check_media_usage
    python manage.py check_media_usage --orphans-only
"""

from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.media_library.models import MediaAsset
from apps.media_library.services import usages


class Command(BaseCommand):
    help = "Ishlatilmayotgan media fayllar va buzilgan bog'lanishlarni ko'rsatadi."

    def add_arguments(self, parser):
        parser.add_argument("--orphans-only", action="store_true")

    def handle(self, *args, **options):
        orphans: list[MediaAsset] = []
        used = 0
        total_bytes = 0

        for asset in MediaAsset.objects.all().iterator(chunk_size=200):
            if usages(asset):
                used += 1
            else:
                orphans.append(asset)
                total_bytes += asset.file_size

        self.stdout.write(f"\nJami fayllar: {used + len(orphans)}")
        self.stdout.write(f"Ishlatilmoqda: {used}")
        self.stdout.write(f"Ishlatilmayapti: {len(orphans)} ({total_bytes // 1024} KB)\n")

        for asset in orphans[:100]:
            self.stdout.write(f"  · {asset.original_filename or asset.pk}  ({asset.file_size // 1024} KB)")
        if len(orphans) > 100:
            self.stdout.write(f"  … va yana {len(orphans) - 100} ta")

        if options["orphans_only"]:
            return

        # A soft-deleted asset that live content still points at: the delete
        # endpoint refuses this, but a direct database change or an older
        # dataset can produce it.
        broken = 0
        for asset in MediaAsset.all_objects.dead().iterator(chunk_size=200):
            references = usages(asset)
            if references:
                broken += 1
                names = ", ".join(f"{item['model']}×{item['count']}" for item in references)
                self.stdout.write(
                    self.style.WARNING(f"  ! o'chirilgan fayl ishlatilmoqda: {asset.pk} — {names}")
                )

        self.stdout.write(
            self.style.SUCCESS("\nBuzilgan bog'lanish yo'q.")
            if broken == 0
            else self.style.ERROR(f"\n{broken} ta buzilgan bog'lanish topildi.")
        )

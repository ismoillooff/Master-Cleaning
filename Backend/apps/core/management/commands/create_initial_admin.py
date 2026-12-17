"""
Bootstrap the first super admin from the environment (§73, §128).

For automated deployments where running `createsuperuser` interactively is not
possible. It refuses to invent anything: no default email, no default password,
no fallback. A CMS with a guessable first account is the most common way one
gets compromised, so there is nothing here to guess.

    CM_ADMIN_EMAIL=... CM_ADMIN_PASSWORD=... python manage.py create_initial_admin
"""

from __future__ import annotations

import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import UserRole

User = get_user_model()


class Command(BaseCommand):
    help = "CM_ADMIN_* muhit o'zgaruvchilaridan birinchi super admin yaratadi."

    def handle(self, *args, **options):
        email = (os.environ.get("CM_ADMIN_EMAIL") or "").strip().lower()
        password = os.environ.get("CM_ADMIN_PASSWORD") or ""
        full_name = (os.environ.get("CM_ADMIN_NAME") or "Super admin").strip()

        if not email or not password:
            raise CommandError(
                "CM_ADMIN_EMAIL va CM_ADMIN_PASSWORD majburiy.\n"
                "Interaktiv muqobil: python manage.py createsuperuser"
            )

        if User.objects.filter(email=email).exists():
            self.stdout.write(f"{email} allaqachon mavjud — hech narsa o'zgartirilmadi.")
            return

        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError(
                "Parol talablarga javob bermaydi:\n  " + "\n  ".join(exc.messages)
            ) from exc

        User.objects.create_user(
            email=email, password=password, full_name=full_name, role=UserRole.SUPER_ADMIN
        )
        # The password is never echoed back, not even here: this command's
        # output usually ends up in a CI log.
        self.stdout.write(self.style.SUCCESS(f"Super admin yaratildi: {email}"))

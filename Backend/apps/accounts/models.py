"""
The account model, defined on day one (§6).

Swapping Django's default User for a custom one after the first migration is a
genuinely painful operation, so it happens here before there is any data — and
email replaces username because that is what an admin panel asks for at the
login screen.
"""

from __future__ import annotations

import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserRole(models.TextChoices):
    """
    Four roles, ordered. Permission checks are rank comparisons rather than
    membership tests, so "admin or above" is one expression and adding a role
    in the middle later does not require rewriting every check (§7).
    """

    VIEWER = "viewer", "Kuzatuvchi"
    EDITOR = "editor", "Muharrir"
    ADMIN = "admin", "Administrator"
    SUPER_ADMIN = "super_admin", "Super admin"

    @classmethod
    def rank(cls, role: str) -> int:
        return ROLE_RANK.get(role, -1)


ROLE_RANK: dict[str, int] = {
    UserRole.VIEWER: 0,
    UserRole.EDITOR: 1,
    UserRole.ADMIN: 2,
    UserRole.SUPER_ADMIN: 3,
}

ROLE_HINTS: dict[str, str] = {
    UserRole.VIEWER: "Faqat ko'radi. Hech narsani o'zgartira olmaydi.",
    UserRole.EDITOR: "Kontent yaratadi va tahrirlaydi. Nashr qila olmaydi, leadlarni ko'rmaydi.",
    UserRole.ADMIN: "Kontent, media, leadlar va nashr qilish. Foydalanuvchilarni boshqarmaydi.",
    UserRole.SUPER_ADMIN: "Hamma narsa, jumladan foydalanuvchilar.",
}


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email: str, password: str | None, **extra):
        if not email:
            raise ValueError("Email manzili majburiy.")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra)
        # set_password hashes with PASSWORD_HASHERS[0]; a None password stores
        # an unusable hash, never an empty one that could be guessed.
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email: str, password: str | None = None, **extra):
        extra.setdefault("role", UserRole.EDITOR)
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email: str, password: str | None = None, **extra):
        extra.setdefault("role", UserRole.SUPER_ADMIN)
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("full_name", "Super admin")
        if extra["is_staff"] is not True or extra["is_superuser"] is not True:
            raise ValueError("Superuser is_staff=True va is_superuser=True bo'lishi kerak.")
        return self._create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    email = models.EmailField("Email", unique=True, max_length=254)
    full_name = models.CharField("To'liq ism", max_length=120)

    role = models.CharField(
        "Rol", max_length=20, choices=UserRole.choices, default=UserRole.EDITOR, db_index=True
    )

    is_active = models.BooleanField("Faol", default=True)
    # Django's own /admin/ is an emergency tool, not the product (§71), so this
    # tracks super admins rather than everyone who can log into the panel.
    is_staff = models.BooleanField("Django admin huquqi", default=False)

    last_login_at = models.DateTimeField(null=True, blank=True, editable=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        verbose_name = "Foydalanuvchi"
        verbose_name_plural = "Foydalanuvchilar"
        ordering = ["full_name", "email"]
        indexes = [models.Index(fields=["role", "is_active"])]

    def __str__(self) -> str:
        return f"{self.full_name} <{self.email}>"

    def save(self, *args, **kwargs):
        self.email = self.email.lower().strip()
        # Django admin access follows the role rather than being set by hand,
        # so there is no way to end up with an editor who can reach /admin/.
        self.is_staff = self.role == UserRole.SUPER_ADMIN
        self.is_superuser = self.role == UserRole.SUPER_ADMIN
        super().save(*args, **kwargs)

    # ── role helpers ─────────────────────────────────────────────────────────

    @property
    def rank(self) -> int:
        return UserRole.rank(self.role)

    def at_least(self, role: str) -> bool:
        return self.is_active and self.rank >= UserRole.rank(role)

    @property
    def is_super_admin(self) -> bool:
        return self.role == UserRole.SUPER_ADMIN

    @property
    def can_publish(self) -> bool:
        return self.at_least(UserRole.ADMIN)

    def touch_login(self) -> None:
        now = timezone.now()
        self.last_login = now
        self.last_login_at = now
        self.save(update_fields=["last_login", "last_login_at", "updated_at"])

from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.accounts"
    label = "accounts"
    verbose_name = "Foydalanuvchilar"

    def ready(self) -> None:
        # Registers the OpenAPI security scheme. Import-for-side-effect is how
        # drf-spectacular discovers extensions.
        from . import schema  # noqa: F401

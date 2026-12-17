from __future__ import annotations

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import ROLE_HINTS, User, UserRole


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    # No `remember_me`: session length is a server policy (SESSION_COOKIE_AGE),
    # not something a client should be able to extend.


class UserSerializer(serializers.ModelSerializer):
    """What the panel shows about an account. No password hash, ever."""

    role_label = serializers.CharField(source="get_role_display", read_only=True)
    role_hint = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "role_label",
            "role_hint",
            "is_active",
            "last_login_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_role_hint(self, obj) -> str:
        return ROLE_HINTS.get(obj.role, "")


class MeSerializer(UserSerializer):
    """
    `/auth/me/` also reports what this user may do.

    The panel uses it to hide controls. The server does not trust it for
    anything — every one of these flags is re-derived from the role on each
    request by the permission classes (§7).
    """

    permissions = serializers.SerializerMethodField()

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ["permissions"]
        read_only_fields = fields

    def get_permissions(self, obj) -> dict:
        return {
            "can_view": obj.at_least(UserRole.VIEWER),
            "can_edit_content": obj.at_least(UserRole.EDITOR),
            "can_publish": obj.at_least(UserRole.ADMIN),
            "can_delete": obj.at_least(UserRole.ADMIN),
            "can_view_leads": obj.at_least(UserRole.ADMIN),
            "can_edit_settings": obj.at_least(UserRole.ADMIN),
            "can_manage_users": obj.at_least(UserRole.SUPER_ADMIN),
        }


class UserWriteSerializer(serializers.ModelSerializer):
    """
    Create and update accounts (super admin only — see UserManagementPermission).

    The password is write-only and run through Django's validators, so the API
    cannot be used to create an account weaker than the login form would allow.
    """

    password = serializers.CharField(
        write_only=True, required=False, allow_blank=False, style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "is_active", "password"]
        read_only_fields = ["id"]

    def validate_email(self, value: str) -> str:
        email = value.lower().strip()
        qs = User.objects.filter(email=email)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Bu email allaqachon ro'yxatdan o'tgan.")
        return email

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": ["Yangi foydalanuvchi uchun parol majburiy."]})

        # A super admin must not be able to lock the organisation out of its
        # own panel by demoting or disabling the account they are using.
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if self.instance is not None and actor is not None and self.instance.pk == actor.pk:
            if "role" in attrs and attrs["role"] != self.instance.role:
                raise serializers.ValidationError(
                    {"role": ["O'z rolingizni o'zgartira olmaysiz."]}
                )
            if attrs.get("is_active") is False:
                raise serializers.ValidationError(
                    {"is_active": ["O'z hisobingizni o'chira olmaysiz."]}
                )
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    new_password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Joriy parol noto'g'ri.")
        return value

    def validate_new_password(self, value: str) -> str:
        user = self.context["request"].user
        try:
            validate_password(value, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate(self, attrs):
        if attrs["current_password"] == attrs["new_password"]:
            raise serializers.ValidationError(
                {"new_password": ["Yangi parol eskisidan farq qilishi kerak."]}
            )
        return attrs

"""
Authentication endpoints and account management (§8, §9).

The login response deliberately says the same thing whether the email is
unknown, the password is wrong or the account is disabled. Distinguishing them
turns the login form into an account-existence oracle, which is how a
credential-stuffing list gets filtered down to the addresses worth attacking.
"""

from __future__ import annotations

from django.contrib.auth import authenticate, update_session_auth_hash
from django.contrib.auth import login as django_login
from django.contrib.auth import logout as django_logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit import services as audit
from common.enums import AuditAction
from common.pagination import AdminPagination
from common.permissions import UserManagementPermission

from .models import ROLE_HINTS, User, UserRole
from .serializers import (
    LoginSerializer,
    MeSerializer,
    PasswordChangeSerializer,
    UserSerializer,
    UserWriteSerializer,
)

INVALID_CREDENTIALS = "Login yoki parol noto'g'ri."


class InvalidCredentials(APIException):
    """
    401, not 403.

    DRF downgrades `AuthenticationFailed` to 403 when the view declares no
    authenticators — which the login view deliberately does not, since there is
    nothing to authenticate yet. A client cannot distinguish "wrong password"
    from "no permission" if both are 403, so the status is set explicitly.
    """

    status_code = status.HTTP_401_UNAUTHORIZED
    default_detail = INVALID_CREDENTIALS
    default_code = "authentication_failed"


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """
    GET first, then log in.

    The admin panel is a fetch client, so it needs the CSRF cookie to exist
    before it can put the token in a header. This endpoint is the one place
    that hands it over.
    """

    authentication_classes: list = []
    permission_classes = [AllowAny]

    @extend_schema(
        responses={200: None},
        description="CSRF cookie'sini o'rnatadi va tokenni qaytaradi.",
    )
    def get(self, request):
        return Response({"csrf_token": get_token(request)})


# csrf_protect, because DRF marks every APIView csrf_exempt and an unprotected
# login endpoint lets an attacker log a victim into an account under the
# attacker's control (login CSRF).
@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]
    throttle_scope = "login"

    @extend_schema(
        request=LoginSerializer,
        responses={200: MeSerializer},
        description="Admin paneliga kirish. Sessiya cookie'si o'rnatiladi.",
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = authenticate(
            request,
            username=serializer.validated_data["email"].lower().strip(),
            password=serializer.validated_data["password"],
        )

        # ModelBackend already returns None for an inactive user; the explicit
        # check keeps that true if another backend is ever added.
        if user is None or not user.is_active:
            audit.record_login(None, request, success=False)
            raise InvalidCredentials()

        # Cycles the session key — an attacker who fixed a session id before
        # login holds a dead one after it.
        django_login(request, user)
        user.touch_login()
        audit.record_login(user, request, success=True)

        return Response(MeSerializer(user, context={"request": request}).data)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses={200: None}, description="Sessiyani tugatish.")
    def post(self, request):
        user = request.user
        audit.record(
            user=user,
            action=AuditAction.LOGOUT,
            entity_type="user",
            entity_id=user.pk,
            summary=user.email,
            request=request,
        )
        django_logout(request)
        return Response({"success": True})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: MeSerializer}, description="Joriy foydalanuvchi.")
    def get(self, request):
        return Response(MeSerializer(request.user, context={"request": request}).data)


class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "login"

    @extend_schema(
        request=PasswordChangeSerializer,
        responses={200: None},
        description="O'z parolini almashtirish.",
    )
    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        # Without this the user is logged out of their own session by the
        # password change, which reads as "the change failed".
        update_session_auth_hash(request, user)

        audit.record(
            user=user,
            action=AuditAction.UPDATE,
            entity_type="user",
            entity_id=user.pk,
            summary="parol o'zgartirildi",
            request=request,
        )
        return Response({"success": True, "detail": "Parol yangilandi."})


class UserViewSet(viewsets.ModelViewSet):
    """
    Account management. Super admin only, reads included (§7).

    Accounts are deactivated rather than deleted: a deleted user turns every
    audit entry and every `created_by` they ever wrote into an anonymous row,
    which destroys the trail those fields exist to keep (§47).
    """

    queryset = User.objects.all().order_by("full_name")
    permission_classes = [UserManagementPermission]
    pagination_class = AdminPagination
    throttle_scope = "admin"
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "full_name"]
    ordering_fields = ["full_name", "email", "created_at", "last_login_at"]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return UserWriteSerializer
        return UserSerializer

    def perform_create(self, serializer):
        user = serializer.save()
        audit.record(
            user=self.request.user,
            action=AuditAction.CREATE,
            entity_type="user",
            entity_id=user.pk,
            summary=f"{user.email} ({user.get_role_display()})",
            request=self.request,
        )

    def perform_update(self, serializer):
        user = serializer.save()
        audit.record(
            user=self.request.user,
            action=AuditAction.UPDATE,
            entity_type="user",
            entity_id=user.pk,
            summary=f"{user.email} ({user.get_role_display()})",
            request=self.request,
        )

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError({"detail": ["O'z hisobingizni o'chira olmaysiz."]})
        if (
            instance.role == UserRole.SUPER_ADMIN
            and User.objects.filter(role=UserRole.SUPER_ADMIN, is_active=True).count() <= 1
        ):
            raise ValidationError(
                {"detail": ["Tizimda kamida bitta faol super admin qolishi kerak."]}
            )

        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        audit.record(
            user=self.request.user,
            action=AuditAction.DELETE,
            entity_type="user",
            entity_id=instance.pk,
            summary=f"{instance.email} o'chirildi (deaktivatsiya)",
            request=self.request,
        )

    def destroy(self, request, *args, **kwargs):
        self.perform_destroy(self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)


class RoleListView(APIView):
    """Role picker options for the admin panel's user form (§118)."""

    permission_classes = [UserManagementPermission]

    @extend_schema(responses={200: None}, description="Mavjud rollar ro'yxati.")
    def get(self, request):
        return Response(
            [
                {"value": value, "label": label, "hint": ROLE_HINTS.get(value, "")}
                for value, label in UserRole.choices
            ]
        )

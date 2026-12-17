from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from common.serializers import AdminModelSerializer, LocalizedField
from common.validators import validate_link_href

from .models import NavigationItem


class PublicNavigationItemSerializer(serializers.ModelSerializer):
    label = LocalizedField()
    children = serializers.SerializerMethodField()

    class Meta:
        model = NavigationItem
        fields = ["id", "label", "url", "open_new_tab", "children"]

    def get_children(self, obj) -> list:
        # Prefetched by the view, so this is a list comprehension over memory
        # rather than a query per row (§81).
        rows = [child for child in obj.children.all() if child.is_live]
        return PublicNavigationItemSerializer(
            sorted(rows, key=lambda item: item.order), many=True, context=self.context
        ).data


class NavigationItemAdminSerializer(AdminModelSerializer):
    label = LocalizedField()

    class Meta:
        model = NavigationItem
        fields = [
            "id",
            "area",
            "label",
            "label_uz",
            "label_ru",
            "url",
            "open_new_tab",
            "parent",
            "order",
            "status",
            "is_enabled",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "label", "created_at", "updated_at"]

    def validate_url(self, value: str) -> str:
        try:
            validate_link_href(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value.strip()

    def validate(self, attrs):
        parent = attrs.get("parent", getattr(self.instance, "parent", None))
        if parent is not None:
            if self.instance is not None and parent.pk == self.instance.pk:
                raise serializers.ValidationError(
                    {"parent": ["Element o'zining ota elementi bo'la olmaydi."]}
                )
            if parent.parent_id:
                raise serializers.ValidationError(
                    {"parent": ["Faqat bitta daraja ichma-ichlik qo'llab-quvvatlanadi."]}
                )
            area = attrs.get("area", getattr(self.instance, "area", None))
            if area and parent.area != area:
                raise serializers.ValidationError(
                    {"parent": ["Ota element boshqa menyuga tegishli."]}
                )
        return attrs

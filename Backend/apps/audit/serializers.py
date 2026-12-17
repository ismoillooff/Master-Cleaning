from __future__ import annotations

from rest_framework import serializers

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    action_label = serializers.CharField(source="get_action_display", read_only=True)
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "user",
            "user_name",
            "action",
            "action_label",
            "entity_type",
            "entity_id",
            "summary",
            "ip_address",
            "created_at",
        ]
        read_only_fields = fields

    def get_user_name(self, obj) -> str:
        # actor_label first: it survives the account being deleted, which is
        # the case the audit log exists for.
        return obj.actor_label or (obj.user.full_name if obj.user else "tizim")

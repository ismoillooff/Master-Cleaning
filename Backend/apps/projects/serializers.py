from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from apps.seo.serializers import SEO_ADMIN_FIELDS
from common.serializers import AdminModelSerializer, LocalizedField
from common.validators import sanitize_html, unique_slug, validate_slug_value

from .models import Project, ProjectMedia


class PublicProjectMediaSerializer(serializers.ModelSerializer):
    media = MediaRefSerializer(read_only=True)

    class Meta:
        model = ProjectMedia
        fields = ["id", "media", "order", "is_cover"]


class ProjectMediaAdminSerializer(serializers.ModelSerializer):
    media_detail = MediaRefSerializer(source="media", read_only=True)

    class Meta:
        model = ProjectMedia
        fields = ["id", "project", "media", "media_detail", "order", "is_cover"]

    def validate(self, attrs):
        project = attrs.get("project", getattr(self.instance, "project", None))
        is_cover = attrs.get("is_cover", getattr(self.instance, "is_cover", False))
        if is_cover and project is not None:
            # The database constraint would reject this too, but a clear
            # message beats an IntegrityError surfacing as a 500.
            clash = ProjectMedia.objects.filter(project=project, is_cover=True)
            if self.instance is not None:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError(
                    {"is_cover": ["Bu loyihada allaqachon muqova rasm bor."]}
                )
        return attrs


class PublicProjectListSerializer(serializers.ModelSerializer):
    title = LocalizedField()
    summary = LocalizedField()
    location = LocalizedField()
    duration = LocalizedField()
    cover = serializers.SerializerMethodField()
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)
    object_type_id = serializers.UUIDField(source="object_type.id", read_only=True, default=None)

    class Meta:
        model = Project
        fields = [
            "id", "slug", "title", "summary", "location", "duration",
            "cover", "service_slug", "object_type_id",
            "area_sqm", "team_size", "project_date", "featured", "order",
        ]

    def get_cover(self, obj) -> dict | None:
        cover = obj.cover
        return MediaRefSerializer(cover, context=self.context).data if cover else None


class PublicProjectDetailSerializer(PublicProjectListSerializer):
    description = LocalizedField()
    gallery = serializers.SerializerMethodField()
    seo_title = LocalizedField()
    meta_description = LocalizedField()

    class Meta(PublicProjectListSerializer.Meta):
        fields = PublicProjectListSerializer.Meta.fields + [
            "description", "gallery", "seo_title", "meta_description", "robots_index",
        ]

    def get_gallery(self, obj) -> list:
        return PublicProjectMediaSerializer(
            obj.media.all(), many=True, context=self.context
        ).data


class ProjectListAdminSerializer(AdminModelSerializer):
    main_image_detail = MediaRefSerializer(source="main_image", read_only=True)
    service_title = serializers.CharField(source="service.title_uz", read_only=True, default="")

    class Meta:
        model = Project
        fields = [
            "id", "slug", "title_uz", "title_ru", "main_image_detail",
            "service", "service_title", "location_uz", "project_date",
            "featured", "order", "status", "is_enabled", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "main_image_detail", "service_title", "created_at", "updated_at"]


class ProjectAdminSerializer(AdminModelSerializer):
    main_image_detail = MediaRefSerializer(source="main_image", read_only=True)
    gallery = PublicProjectMediaSerializer(source="media", many=True, read_only=True)

    class Meta:
        model = Project
        fields = [
            "id", "slug",
            "title_uz", "title_ru",
            "summary_uz", "summary_ru",
            "description_uz", "description_ru",
            "main_image", "main_image_detail", "gallery",
            "service", "object_type",
            "location_uz", "location_ru",
            "area_sqm", "team_size",
            "duration_uz", "duration_ru",
            "project_date",
            "featured", "order", "status", "is_enabled", "published_at",
            *SEO_ADMIN_FIELDS,
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "main_image_detail", "gallery", "published_at", "created_at", "updated_at",
        ]
        # Derived from the title when omitted — see `validate()`.
        extra_kwargs = {"slug": {"required": False}}

    def validate_slug(self, value: str) -> str:
        try:
            validate_slug_value(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate_description_uz(self, value: str) -> str:
        return sanitize_html(value)

    def validate_description_ru(self, value: str) -> str:
        return sanitize_html(value)

    def validate(self, attrs):
        if not attrs.get("slug") and self.instance is None:
            attrs["slug"] = unique_slug(Project, attrs.get("title_uz", ""), instance=None)
        return attrs

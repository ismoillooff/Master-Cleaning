from __future__ import annotations

from rest_framework import serializers

from apps.media_library.serializers import MediaRefSerializer
from common.enums import VideoPlatform
from common.serializers import AdminModelSerializer, LocalizedField

from .models import VideoMedia
from .parsers import UNSUPPORTED_MESSAGE, detect


class PublicVideoSerializer(serializers.ModelSerializer):
    """
    What the video library section renders (§54).

    `embed_url` is a URL, not an HTML blob: the frontend builds its own iframe
    with its own sandbox and loading attributes. Returning markup would hand
    the backend control of something it cannot see the consequences of.
    """

    title = LocalizedField()
    description = LocalizedField()
    poster = MediaRefSerializer(read_only=True)
    embed_url = serializers.CharField(read_only=True)
    thumbnail_url = serializers.SerializerMethodField()
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)

    class Meta:
        model = VideoMedia
        fields = [
            "id", "platform", "external_id", "canonical_url", "embed_url",
            "title", "description", "poster", "thumbnail_url",
            "service_slug", "featured", "order",
        ]

    def get_thumbnail_url(self, obj) -> str | None:
        """
        Poster first, then YouTube's derived thumbnail. Instagram without a
        poster returns null — an honest "nothing to show" rather than a
        placeholder pretending to be a still from the video.
        """
        if obj.poster_id and obj.poster:
            from common.utils import absolute_url

            return absolute_url(self.context.get("request"), obj.poster.thumbnail_url)
        return obj.derived_thumbnail


class VideoAdminSerializer(AdminModelSerializer):
    """
    Write by pasting a URL.

    `platform`, `external_id` and `canonical_url` are all derived and
    read-only: letting a client set them would let it point a "YouTube" row at
    an arbitrary id, which is the whole thing the parser exists to prevent.
    """

    poster_detail = MediaRefSerializer(source="poster", read_only=True)
    embed_url = serializers.CharField(read_only=True)
    derived_thumbnail = serializers.CharField(read_only=True)
    detected_label = serializers.SerializerMethodField()

    class Meta:
        model = VideoMedia
        fields = [
            "id", "url", "platform", "external_id", "canonical_url", "embed_url",
            "title_uz", "title_ru", "description_uz", "description_ru",
            "poster", "poster_detail", "derived_thumbnail", "detected_label",
            "service", "project",
            "featured", "order", "status", "is_enabled", "published_at",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "platform", "external_id", "canonical_url", "embed_url",
            "poster_detail", "derived_thumbnail", "detected_label",
            "published_at", "created_at", "updated_at",
        ]

    def get_detected_label(self, obj) -> str:
        return "YouTube" if obj.platform == VideoPlatform.YOUTUBE else "Instagram"

    def validate_url(self, value: str) -> str:
        detected = detect(value)
        if detected is None:
            raise serializers.ValidationError(UNSUPPORTED_MESSAGE)
        self._detected = detected
        return detected.canonical_url

    def validate(self, attrs):
        detected = getattr(self, "_detected", None)
        if detected is not None:
            attrs["platform"] = detected.platform
            attrs["external_id"] = detected.external_id
            attrs["canonical_url"] = detected.canonical_url

            duplicate = VideoMedia.all_objects.filter(
                platform=detected.platform, external_id=detected.external_id
            )
            if self.instance is not None:
                duplicate = duplicate.exclude(pk=self.instance.pk)
            existing = duplicate.first()
            if existing is not None:
                # A soft-deleted row still holds the unique (platform,
                # external_id) pair, so "already in the library" would send an
                # editor looking for a video they cannot see anywhere.
                raise serializers.ValidationError(
                    {
                        "url": [
                            "Bu video savatda — uni tiklang."
                            if existing.deleted_at is not None
                            else "Bu video allaqachon kutubxonada bor."
                        ]
                    }
                )

        platform = attrs.get("platform", getattr(self.instance, "platform", None))
        poster = attrs.get("poster", getattr(self.instance, "poster", None))
        status = attrs.get("status", getattr(self.instance, "status", None))

        # Instagram has no public thumbnail, so publishing one without a poster
        # would ship a blank tile into the video grid (§34).
        if platform == VideoPlatform.INSTAGRAM and status == "published" and poster is None:
            raise serializers.ValidationError(
                {"poster": ["Instagram videosi uchun poster majburiy — platformada thumbnail yo'q."]}
            )
        return attrs


class VideoDetectSerializer(serializers.Serializer):
    """Input for the "paste a URL and tell me what it is" helper (§118)."""

    url = serializers.CharField(max_length=500)

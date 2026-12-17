"""
YouTube and Instagram URL recognition (§32, §33, §34).

── WHY AN ALLOWLIST AND NOT A GENERIC EMBED ─────────────────────────────────
Accepting any URL and dropping it into an <iframe> hands whoever can reach the
admin the ability to frame arbitrary content on the public site — a phishing
page under the client's own domain, in the client's own layout. Only these two
hosts are recognised, and the embed URL is REBUILT from the extracted id rather
than passed through, so no query string an editor pastes survives into the
page.

── WHY AN EXTRACTED ID AND NOT THE URL ──────────────────────────────────────
The same video reaches an editor as youtu.be/X, youtube.com/watch?v=X and
youtube.com/shorts/X. Storing the URL would make those three separate rows
pointing at one video; storing the id makes them one, which is what the unique
constraint on (platform, external_id) enforces.

Nothing here fetches anything. No metadata is scraped, no file is downloaded,
and no title is invented — the YouTube thumbnail is derived from the id by
string construction, and Instagram, which publishes no such endpoint, honestly
returns none and asks the editor for a poster instead (§34).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import parse_qs, urlparse

from common.enums import VideoPlatform

YOUTUBE_HOSTS = frozenset(
    {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"}
)
INSTAGRAM_HOSTS = frozenset({"instagram.com", "www.instagram.com"})

YOUTUBE_ID = re.compile(r"^[\w-]{11}$")
INSTAGRAM_ID = re.compile(r"^[\w-]{5,20}$")

UNSUPPORTED_MESSAGE = (
    "Bu URL qo'llab-quvvatlanmaydi. Faqat YouTube va Instagram havolalari qabul qilinadi."
)


@dataclass(frozen=True)
class DetectedVideo:
    platform: str
    external_id: str
    canonical_url: str
    embed_url: str
    thumbnail_url: str | None
    label: str


def _parse(raw: str):
    text = (raw or "").strip()
    if not text:
        return None
    # Editors paste "youtu.be/abc" as often as a full URL.
    if not re.match(r"^https?://", text, re.IGNORECASE):
        if re.match(r"^[a-z][a-z0-9+.-]*:", text, re.IGNORECASE):
            # Some other scheme — javascript:, data:, file:. Never guessed at.
            return None
        text = f"https://{text}"
    try:
        parsed = urlparse(text)
    except ValueError:
        return None
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return None
    return parsed


def _youtube(parsed) -> DetectedVideo | None:
    host = parsed.hostname.lower()
    segments = [segment for segment in parsed.path.split("/") if segment]

    if host.endswith("youtu.be"):
        video_id = segments[0] if segments else None
    elif segments and segments[0] == "watch":
        video_id = (parse_qs(parsed.query).get("v") or [None])[0]
    elif segments and segments[0] in ("shorts", "embed", "live", "v"):
        video_id = segments[1] if len(segments) > 1 else None
    else:
        video_id = None

    if not video_id or not YOUTUBE_ID.match(video_id):
        return None

    return DetectedVideo(
        platform=VideoPlatform.YOUTUBE,
        external_id=video_id,
        canonical_url=f"https://www.youtube.com/watch?v={video_id}",
        # nocookie + rel=0: the embed must not advertise other channels on a
        # corporate site, and must not set cookies before consent.
        embed_url=f"https://www.youtube-nocookie.com/embed/{video_id}?rel=0&modestbranding=1",
        thumbnail_url=f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        label="YouTube video aniqlandi",
    )


def _instagram(parsed) -> DetectedVideo | None:
    segments = [segment for segment in parsed.path.split("/") if segment]
    kinds = ("reel", "reels", "p", "tv")
    index = next((i for i, segment in enumerate(segments) if segment in kinds), None)
    if index is None:
        return None

    kind = "reel" if segments[index] == "reels" else segments[index]
    external_id = segments[index + 1] if len(segments) > index + 1 else None
    if not external_id or not INSTAGRAM_ID.match(external_id):
        return None

    return DetectedVideo(
        platform=VideoPlatform.INSTAGRAM,
        external_id=external_id,
        canonical_url=f"https://www.instagram.com/{kind}/{external_id}/",
        embed_url=f"https://www.instagram.com/{kind}/{external_id}/embed/",
        # Instagram publishes no public thumbnail endpoint. Returning None here
        # is what makes the admin ask for a poster upload instead of the site
        # showing a grey box (§34).
        thumbnail_url=None,
        label="Instagram Reel aniqlandi" if kind == "reel" else "Instagram video aniqlandi",
    )


def detect(raw: str) -> DetectedVideo | None:
    parsed = _parse(raw)
    if parsed is None:
        return None
    host = parsed.hostname.lower()
    if host in YOUTUBE_HOSTS:
        return _youtube(parsed)
    if host in INSTAGRAM_HOSTS:
        return _instagram(parsed)
    return None


def embed_url_for(platform: str, external_id: str) -> str | None:
    """Rebuilt from stored fields — a stored URL is never trusted (§32)."""
    if platform == VideoPlatform.YOUTUBE and YOUTUBE_ID.match(external_id or ""):
        return f"https://www.youtube-nocookie.com/embed/{external_id}?rel=0&modestbranding=1"
    if platform == VideoPlatform.INSTAGRAM and INSTAGRAM_ID.match(external_id or ""):
        return f"https://www.instagram.com/reel/{external_id}/embed/"
    return None


def thumbnail_for(platform: str, external_id: str) -> str | None:
    if platform == VideoPlatform.YOUTUBE and YOUTUBE_ID.match(external_id or ""):
        return f"https://i.ytimg.com/vi/{external_id}/hqdefault.jpg"
    return None

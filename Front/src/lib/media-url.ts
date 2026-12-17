/**
 * Social media URL normalisation.
 * ─────────────────────────────────────────────────────────────────────────
 * One job: turn a link somebody pasted into a structure the site can render
 * safely, or refuse it. Nothing downstream of this file ever sees a raw URL.
 *
 * ── WHY THIS IS A SECURITY BOUNDARY, NOT A CONVENIENCE ───────────────────
 * Everything this returns ends up as an `iframe src`. An embed whose source
 * is decided by a string that arrived from outside the codebase is a way to
 * put an arbitrary origin inside the page — so the host is checked against an
 * explicit allow-list using the parsed URL's `hostname`, never a
 * `url.includes("youtube")` test. `https://youtube.com.attacker.tld/watch?v=x`
 * passes the second check and fails this one.
 *
 * The IDs are validated too, and the embed URLs are BUILT from the validated
 * ID rather than passed through. So even a link carrying extra path segments,
 * a redirect parameter or an injected query string yields a canonical embed
 * URL made of nothing but characters this file has already checked.
 *
 * ── WHAT IT DELIBERATELY DOES NOT DO ─────────────────────────────────────
 * No network calls, no scraping, no page fetching, no stream extraction. A
 * URL is parsed as text. Whether the video still exists, is public, or allows
 * embedding is not knowable here and is handled where it is knowable: at
 * render time, by failing gracefully.
 */

export type MediaPlatform = "youtube" | "instagram";

/** What kind of thing the link points at — it decides the embed path. */
export type MediaKind = "video" | "short" | "reel" | "post" | "tv";

export type ParsedMedia = {
  platform: MediaPlatform;
  kind: MediaKind;
  /** Video ID / shortcode. Validated against the platform's own alphabet. */
  externalId: string;
  /** The public page, for "open on YouTube / Instagram" fallbacks. */
  canonicalUrl: string;
  /** Built from `externalId`; safe to use as an iframe src. */
  embedUrl: string;
  /**
   * Derivable poster, where the platform publishes a stable one. YouTube
   * does; Instagram does not — its thumbnails are signed and expiring, so
   * they come from the oEmbed route at render time instead.
   */
  thumbnailUrl: string | null;
};

/* ── Allow-lists ─────────────────────────────────────────────────────────
   Exact hostnames. Not suffix matching: `evil-youtube.com` and
   `youtube.com.evil.tld` both end or start with a legitimate string. */

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
]);

/** Every host any part of this system is allowed to frame. */
export const EMBED_HOSTS: readonly string[] = [
  ...YOUTUBE_HOSTS,
  ...INSTAGRAM_HOSTS,
];

/** YouTube IDs are exactly 11 characters of URL-safe base64. */
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
/** Instagram shortcodes are the same alphabet, variable length. */
const INSTAGRAM_CODE = /^[A-Za-z0-9_-]{5,24}$/;

/**
 * The player is loaded from the no-cookie host deliberately (§ privacy): it
 * defers YouTube's tracking cookies until playback actually starts, and the
 * player only ever mounts after an explicit click here.
 *
 * `autoplay=1` is honest rather than aggressive — this URL is only ever built
 * for a frame the visitor has just clicked, so the click IS the gesture.
 * Nothing on this site mounts a player on load.
 */
const youtubeEmbed = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}` +
  `?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

/** Instagram's own documented embed view of a public post. */
const instagramEmbed = (kind: MediaKind, code: string) =>
  `https://www.instagram.com/${kind === "reel" ? "reel" : kind === "tv" ? "tv" : "p"}/${code}/embed/`;

const instagramCanonical = (kind: MediaKind, code: string) =>
  `https://www.instagram.com/${kind === "reel" ? "reel" : kind === "tv" ? "tv" : "p"}/${code}/`;

function parseYouTube(u: URL): ParsedMedia | null {
  // Path segments, empties dropped — so a trailing slash or a double slash
  // cannot shift the position the ID is read from.
  const seg = u.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  let kind: MediaKind = "video";

  if (u.hostname === "youtu.be" || u.hostname === "www.youtu.be") {
    id = seg[0] ?? null;
  } else if (seg.length === 0) {
    id = u.searchParams.get("v");
  } else {
    switch (seg[0]) {
      case "watch":
        id = u.searchParams.get("v");
        break;
      case "shorts":
        id = seg[1] ?? null;
        kind = "short";
        break;
      case "embed":
      case "v":
      case "live":
        id = seg[1] ?? null;
        break;
      default:
        // `/watch` with the id in the query is the only other real shape, and
        // it is already covered above. Anything else is not a video link.
        id = u.searchParams.get("v");
    }
  }

  if (!id || !YOUTUBE_ID.test(id)) return null;

  return {
    platform: "youtube",
    kind,
    externalId: id,
    // Rebuilt, never the input: the original may carry a playlist, a start
    // offset, or a tracking parameter that has no business being republished.
    canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
    embedUrl: youtubeEmbed(id),
    // `maxresdefault` does not exist for every upload; the tile falls back to
    // `hqdefault`, which always does. See `MediaPoster`.
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  };
}

function parseInstagram(u: URL): ParsedMedia | null {
  const seg = u.pathname.split("/").filter(Boolean);

  // Both `/reel/CODE` and `/profile/reel/CODE` are handed out by the app, so
  // the type marker is located rather than assumed to be first.
  const at = seg.findIndex((s) => s === "reel" || s === "reels" || s === "p" || s === "tv");
  if (at === -1) return null;

  const code = seg[at + 1];
  if (!code || !INSTAGRAM_CODE.test(code)) return null;

  const marker = seg[at];
  const kind: MediaKind = marker === "p" ? "post" : marker === "tv" ? "tv" : "reel";

  return {
    platform: "instagram",
    kind,
    externalId: code,
    canonicalUrl: instagramCanonical(kind, code),
    embedUrl: instagramEmbed(kind, code),
    thumbnailUrl: null,
  };
}

/**
 * Parse a pasted link. Returns `null` for anything unsupported — an unknown
 * host, a profile page, a playlist, a malformed URL, a `javascript:` scheme.
 * Callers treat `null` as "this entry does not render", never as an error to
 * surface to a visitor.
 */
export function parseMediaUrl(input: string): ParsedMedia | null {
  if (typeof input !== "string" || input.length === 0 || input.length > 2048) {
    return null;
  }

  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }

  // Scheme first. `javascript:` and `data:` parse perfectly well as URLs.
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  const host = u.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.has(host)) return parseYouTube(u);
  if (INSTAGRAM_HOSTS.has(host)) return parseInstagram(u);
  return null;
}

/**
 * Identity of a piece of content, independent of which of its many URL forms
 * was pasted. `youtu.be/X`, `youtube.com/watch?v=X` and `youtube.com/embed/X`
 * all collapse to the same key, which is what makes duplicate detection work.
 */
export function mediaKey(parsed: ParsedMedia): string {
  return `${parsed.platform}:${parsed.externalId}`;
}

/**
 * Validation result shaped for a future "paste a link" admin field, so the
 * form and the build-time data go through exactly one implementation.
 */
export type UrlCheck =
  | { ok: true; parsed: ParsedMedia }
  | { ok: false; reason: "empty" | "unsupported" };

export function checkMediaUrl(input: string): UrlCheck {
  if (!input || !input.trim()) return { ok: false, reason: "empty" };
  const parsed = parseMediaUrl(input);
  return parsed ? { ok: true, parsed } : { ok: false, reason: "unsupported" };
}

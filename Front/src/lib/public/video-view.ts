import type { ServiceCardView, VideoView } from "./view";

/**
 * The video library's view model.
 * ─────────────────────────────────────────────────────────────────────────
 * ── WHAT CROSSES THE SERVER → CLIENT BOUNDARY ────────────────────────────
 * Flat, already-translated, already-parsed and JSON-serialisable. The client
 * never receives a raw URL to interpret, never re-runs a parser, and never
 * decides which language it is in — so the interactive layer cannot disagree
 * with the server about any of those.
 *
 * ── WHERE IT COMES FROM NOW ──────────────────────────────────────────────
 * Django. `embed_url` is built server-side from a validated platform ID, and
 * this file never sees a link an editor typed — which is what keeps the
 * "paste any URL" admin field from becoming an arbitrary-iframe-src hole.
 *
 * ── THE CATEGORY IS A SERVICE, NOT AN ENUM ───────────────────────────────
 * It used to be a fixed union mirroring the seven services in code. It is now
 * the service's slug plus its already-translated title, because the admin can
 * add an eighth service and the filter bar has to grow with it. A hardcoded
 * union would have silently dropped that service's videos into "other".
 */

/**
 * A shape hint, not a box. The grid gives every slot its own height and the
 * poster is cropped to fill it; this only tells the planner which slot a clip
 * belongs in, so a vertical Reel is never placed in a wide landscape frame.
 */
export type MediaAspect = "landscape" | "portrait" | "square";

export type MediaView = {
  id: string;
  platform: "youtube" | "instagram";
  /** Service slug, or "" for a clip attached to no service. */
  service: string;
  /** That service's title, already in the reader's language. */
  serviceLabel: string;
  aspect: MediaAspect;
  featured: boolean;
  title?: string;
  description?: string;
  /** The public page — the "open on YouTube / Instagram" destination. */
  canonicalUrl: string;
  /** Built by Django from a validated ID; the only string used as an iframe src. */
  embedUrl: string;
  /** Custom poster if the editor set one, else the platform's own still. */
  posterRemote: string | null;
};

/**
 * Aspect, inferred rather than stored.
 *
 * There is no aspect field in the admin, on purpose: it is a fact about the
 * file, not an editorial decision, and asking an editor to classify their own
 * video is asking them to get it wrong. A custom poster's real dimensions win
 * when they exist; otherwise the platform decides, and it decides reliably —
 * Instagram Reels are vertical and YouTube is not.
 */
function aspectOf(video: VideoView): MediaAspect {
  const { posterWidth: w, posterHeight: h } = video;
  if (w && h) {
    const ratio = w / h;
    if (ratio < 0.9) return "portrait";
    if (ratio < 1.15) return "square";
    return "landscape";
  }
  return video.platform === "instagram" ? "portrait" : "landscape";
}

export function toMediaViews(
  videos: VideoView[],
  services: ServiceCardView[],
): MediaView[] {
  const titleBySlug = new Map(services.map((s) => [s.slug, s.short || s.title]));

  return videos.map((video) => ({
    id: video.id,
    platform: video.platform,
    service: video.serviceSlug ?? "",
    serviceLabel: video.serviceSlug
      ? (titleBySlug.get(video.serviceSlug) ?? video.serviceSlug)
      : "",
    aspect: aspectOf(video),
    featured: video.featured,
    title: video.title || undefined,
    description: video.description || undefined,
    canonicalUrl: video.canonicalUrl,
    embedUrl: video.embedUrl,
    posterRemote: video.poster,
  }));
}

/** The categories the filter bar offers — only services that actually have clips. */
export function mediaCategories(
  views: MediaView[],
  services: ServiceCardView[],
): { slug: string; label: string }[] {
  const present = new Set(views.map((v) => v.service).filter(Boolean));
  return services
    .filter((service) => present.has(service.slug))
    .map((service) => ({ slug: service.slug, label: service.short || service.title }));
}

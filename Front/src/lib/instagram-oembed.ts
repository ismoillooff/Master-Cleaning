import { parseMediaUrl } from "@/lib/media-url";

/**
 * Instagram oEmbed — official Meta endpoint, used for METADATA only.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * ── WHAT THIS IS FOR ─────────────────────────────────────────────────────
 * A poster. Instagram does not publish a stable thumbnail URL the way YouTube
 * does, so without this every Reel tile would fall back to a placeholder and
 * the gallery would be half-blank. oEmbed is the one sanctioned way to learn
 * a public post's thumbnail and author, so that is what it is asked for.
 *
 * ── WHY THE RETURNED HTML IS NOT USED ────────────────────────────────────
 * The response also carries a ready-made `html` blob. Rendering it would mean
 * `dangerouslySetInnerHTML` plus Instagram's `embed.js` on the page — a
 * third-party script with DOM write access, and a rule ("never inject
 * arbitrary HTML") broken for a convenience. Playback instead uses
 * Instagram's own documented `/embed/` view inside an iframe whose src this
 * codebase builds from a validated shortcode. Same official surface, no
 * injection, no extra script, and the frame can be unmounted to stop
 * playback — which an injected script cannot promise.
 *
 * ── WHEN IT IS NOT CONFIGURED ────────────────────────────────────────────
 * Meta requires an app token. Without one this returns `null` and the whole
 * feature still works: tiles show the Clean Master poster (or the pending
 * frame), and playback still opens the official embed. Nothing errors, and
 * nothing is fabricated. Set both to enable it:
 *
 *   INSTAGRAM_APP_ID=...        (Meta app ID)
 *   INSTAGRAM_CLIENT_TOKEN=...  (that app's client token)
 *
 * or a single pre-joined token:
 *
 *   INSTAGRAM_OEMBED_TOKEN=appid|clienttoken
 */

export type InstagramOEmbed = {
  thumbnailUrl: string | null;
  authorName: string | null;
  width: number | null;
  height: number | null;
};

/** Meta pins oEmbed to a Graph API version; bump deliberately, not silently. */
const GRAPH_VERSION = "v21.0";

function accessToken(): string | null {
  const joined = process.env.INSTAGRAM_OEMBED_TOKEN;
  if (joined) return joined;
  const id = process.env.INSTAGRAM_APP_ID;
  const secret = process.env.INSTAGRAM_CLIENT_TOKEN;
  return id && secret ? `${id}|${secret}` : null;
}

export function isInstagramOEmbedConfigured(): boolean {
  return accessToken() !== null;
}

/**
 * Look up one public post.
 *
 * Every failure mode — no token, private post, deleted post, embedding
 * disabled, Meta rate limit, network timeout — collapses to `null`. Callers
 * are not asked to tell them apart, because the page's response to all of
 * them is identical: use the Clean Master poster and offer the public link.
 */
export async function fetchInstagramOEmbed(
  url: string,
): Promise<InstagramOEmbed | null> {
  // The URL is re-parsed here rather than trusted from the caller: this
  // function is the thing that makes an outbound request, so it is the thing
  // that must be sure where the request is going.
  const parsed = parseMediaUrl(url);
  if (!parsed || parsed.platform !== "instagram") return null;

  const token = accessToken();
  if (!token) return null;

  const endpoint = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/instagram_oembed`,
  );
  endpoint.searchParams.set("url", parsed.canonicalUrl);
  endpoint.searchParams.set("access_token", token);
  // `omitscript` because the script is exactly what is not wanted; it keeps
  // the response to the metadata this call is actually for.
  endpoint.searchParams.set("omitscript", "true");
  endpoint.searchParams.set("fields", "thumbnail_url,author_name,width,height");

  try {
    const res = await fetch(endpoint, {
      // A day. Thumbnails are stable for far longer than that, and this
      // caps Meta at one request per post per day no matter how much traffic
      // the services page takes.
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) return null;

    const data: unknown = await res.json();
    if (typeof data !== "object" || data === null) return null;
    const d = data as Record<string, unknown>;

    return {
      thumbnailUrl: typeof d.thumbnail_url === "string" ? d.thumbnail_url : null,
      authorName: typeof d.author_name === "string" ? d.author_name : null,
      width: typeof d.width === "number" ? d.width : null,
      height: typeof d.height === "number" ? d.height : null,
    };
  } catch {
    // Timeout, DNS, TLS, malformed JSON. A gallery poster is not worth a 500.
    return null;
  }
}

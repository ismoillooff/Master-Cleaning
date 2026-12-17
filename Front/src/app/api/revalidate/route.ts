import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { ALL_TAGS, ENTITY_TAGS, ROUTE_PATTERNS } from "@/lib/public/tags";

/**
 * Django tells the website that published content changed.
 * ─────────────────────────────────────────────────────────────────────────
 * This is the last link in the chain the whole migration exists for:
 *
 *   admin publishes → Django commits → POST here → tags retired
 *   → next request re-renders from the API → visitor sees the change
 *
 * Without it the site is static until the ISR window expires or somebody
 * redeploys, which is exactly the "edit the source code to change the site"
 * situation the admin panel replaces.
 *
 * ── AUTHENTICATION ───────────────────────────────────────────────────────
 * A shared secret in a header, compared in constant time. Not a query string:
 * those end up in access logs, browser history and referrer headers. Not
 * unauthenticated: a public revalidation endpoint is a free cache-stampede
 * button for anyone who finds the URL.
 *
 * The secret is required. A deployment that forgets `REVALIDATE_SECRET` gets
 * 503 on every ping — loud, and fixable — rather than an open endpoint.
 *
 * ── IT ONLY EVER INVALIDATES ─────────────────────────────────────────────
 * The worst a valid request can do is make pages re-read Django. It cannot
 * write, cannot read content back, and returns nothing about the site's state.
 * That is why a leaked secret is a nuisance and not a breach.
 */

export const runtime = "nodejs";
/** Never cached, never prerendered: it is an effect, not a page. */
export const dynamic = "force-dynamic";

const SECRET = process.env.REVALIDATE_SECRET ?? "";

type Payload = {
  /** Django's `audit_entity` — "service", "partner", "site_settings"… */
  entity?: string;
  /** Optional explicit paths, e.g. ["/uz/xizmatlar"]. */
  paths?: string[];
};

export async function POST(request: Request) {
  if (!SECRET) {
    // Deliberately not "unauthorised": the caller did nothing wrong, this
    // deployment is misconfigured, and the log line should say so.
    console.error("[revalidate] REVALIDATE_SECRET is not set — refusing to revalidate");
    return NextResponse.json(
      { revalidated: false, error: "not_configured" },
      { status: 503 },
    );
  }

  const provided = request.headers.get("x-revalidate-secret") ?? "";
  if (!safeEqual(provided, SECRET)) {
    return NextResponse.json({ revalidated: false, error: "unauthorised" }, { status: 401 });
  }

  let payload: Payload = {};
  try {
    payload = (await request.json()) as Payload;
  } catch {
    // An empty or unparseable body means "something changed, I am not sure
    // what". Retiring everything is correct and cheap: the cost is one
    // re-render per page, the cost of guessing wrong is a stale site.
  }

  const entity = payload.entity ?? "content";
  const tags = ENTITY_TAGS[entity] ?? ALL_TAGS;
  // `{ expire: 0 }`, not the recommended `"max"`.
  //
  // `"max"` marks a tag stale and serves the OLD page once while fetching the
  // new one behind it. That is right for a blog and wrong here: the editor
  // presses Publish, switches tabs and refreshes — and with stale-while-
  // revalidate they would see the previous version and conclude the panel is
  // broken. Next's own guidance names this case: external systems calling a
  // route handler that require data to expire immediately.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  // …and the route entries themselves, so a page that was prerendered is
  // rebuilt rather than replayed. See ROUTE_PATTERNS for why this is not
  // selective.
  for (const pattern of ROUTE_PATTERNS) revalidatePath(pattern, "page");

  // Explicit paths are additive. Django sends them for changes whose blast
  // radius it knows better than this route does — a renamed service slug, say,
  // where the OLD path also has to be dropped and no pattern can express that.
  const paths = (payload.paths ?? []).filter(isSafePath);
  for (const path of paths) revalidatePath(path);

  return NextResponse.json({ revalidated: true, entity, tags, paths });
}

/**
 * Only site-relative paths, and no traversal.
 *
 * `revalidatePath` takes a route, not a URL. Passing something absolute or
 * containing `..` cannot escape the cache, but it can quietly do nothing while
 * looking like it worked — and a revalidation that silently no-ops is the
 * hardest kind of stale-content bug to find.
 */
function isSafePath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("..")
  );
}

/** Constant-time compare, so a wrong secret cannot be found one byte at a time. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

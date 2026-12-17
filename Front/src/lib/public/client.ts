import "server-only";

import { PUBLIC_API } from "@/lib/api/config";
import type { Tag } from "./tags";

/**
 * How the public website reads Django.
 * ─────────────────────────────────────────────────────────────────────────
 * ── SERVER ONLY ──────────────────────────────────────────────────────────
 * `server-only` is not decoration. Public pages are server-rendered so the
 * markup a visitor and a crawler receive already contains the content; a
 * component that imported this into the browser would turn a rendered section
 * into a loading spinner and lose the SEO with it.
 *
 * ── THE PUBLIC API, NEVER THE ADMIN API ──────────────────────────────────
 * `PUBLIC_API` only. `/api/v1/public/…` serves `Model.objects.live()` — the
 * published, enabled, not-deleted rows — with field lists that contain no
 * internal notes, no draft columns and no leads. The admin API is
 * authenticated and has no business being reachable from a page a stranger
 * can load.
 *
 * ── CACHING ──────────────────────────────────────────────────────────────
 * Every read is tagged. Django POSTs the entity it changed to the
 * revalidation route, which retires that tag. Between publishes the page is
 * static; a publish makes it stale within one request. `revalidate` is a
 * backstop for a revalidation ping that never arrives — a wrong number, a
 * restarted frontend — so the site is at worst a few minutes behind rather
 * than indefinitely wrong.
 *
 * ── FAILURE ──────────────────────────────────────────────────────────────
 * `fetchPublic` returns `null` when Django is unreachable or answers badly,
 * and never throws. A marketing site whose backend hiccups should drop the
 * partner strip, not the page — see how each query in `queries.ts` names its
 * own fallback.
 */

/** Backstop only. The tag is what actually makes a publish visible. */
const REVALIDATE_SECONDS = 300;

export type Locale = "uz" | "ru";

type Options = {
  /** Cache tags. Django's entity names — see `tags.ts`. */
  tags: Tag[];
  /** Query string, `lang` included by the caller helpers. */
  query?: Record<string, string | number | boolean | undefined>;
};

export async function fetchPublic<T>(path: string, options: Options): Promise<T | null> {
  const url = new URL(`${PUBLIC_API}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { tags: options.tags, revalidate: REVALIDATE_SECONDS },
    });

    if (!response.ok) {
      // A 404 on a detail route is an ordinary answer ("no such service"), so
      // it is logged at the same level as anything else and handled by the
      // caller returning null — not thrown into the page.
      warn(`${url.pathname} answered ${response.status}`);
      return null;
    }
    return (await response.json()) as T;
  } catch (cause) {
    warn(`${url.pathname} unreachable: ${String(cause)}`);
    return null;
  }
}

/**
 * Django paginates public lists. Callers want the rows.
 *
 * `page_size` is passed explicitly rather than trusting the default: a
 * marquee that silently stops at the twentieth partner because a default
 * changed is exactly the kind of bug nobody reports.
 */
export async function fetchPublicList<T>(
  path: string,
  options: Options & { pageSize?: number },
): Promise<T[]> {
  const payload = await fetchPublic<{ results?: T[] } | T[]>(path, {
    tags: options.tags,
    query: { page_size: options.pageSize ?? 100, ...options.query },
  });
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  return payload.results ?? [];
}

function warn(message: string) {
  // Server-side only; a visitor never sees this. Kept as a warning rather than
  // an error because the site is designed to survive it.
  console.warn(`[public-api] ${message}`);
}

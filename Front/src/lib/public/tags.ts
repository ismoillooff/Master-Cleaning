/**
 * The cache contract between Django and Next.js.
 * ─────────────────────────────────────────────────────────────────────────
 * Every public read is tagged with the Django entity it came from. When the
 * admin publishes something, Django POSTs `{"entity": "service", …}` to the
 * revalidation route, which calls `revalidateTag("service")` — and every page
 * that read a service rebuilds on its next request.
 *
 * The strings here ARE the entity names Django sends (`audit_entity` on each
 * viewset). They are in one file, imported by both the reader and the
 * revalidation route, so a tag cannot be spelled one way where it is written
 * and another where it is invalidated — which would fail silently as "the
 * admin saved but the site did not change".
 *
 * This file is deliberately dependency-free: the revalidation route is a
 * Node runtime handler and must not drag `server-only` fetch helpers in.
 */

export const TAGS = {
  service: "service",
  project: "project",
  partner: "partner",
  video: "video",
  faq: "faq",
  beforeAfter: "before_after",
  stat: "stat",
  processStep: "process_step",
  page: "page",
  navigation: "navigation",
  settings: "site_settings",
  seo: "seo",
  objectType: "object_type",
} as const;

export type Tag = (typeof TAGS)[keyof typeof TAGS];

/**
 * What else a change to one entity affects.
 *
 * A service image lives in the media library, a gallery membership is its own
 * row, a content block is another — Django names those `media`,
 * `service_image`, `service_block`, and a visitor sees them as part of the
 * service. Mapping them here means the panel's "attach a photo" button
 * refreshes the page that photo appears on, without the backend needing to
 * know how the frontend is organised.
 *
 * Erring wide is correct: an unnecessary tag costs one re-render, a missing
 * one shows stale content until the ISR window expires.
 */
export const ENTITY_TAGS: Record<string, Tag[]> = {
  service: [TAGS.service],
  service_block: [TAGS.service],
  service_image: [TAGS.service],
  object_type: [TAGS.objectType, TAGS.service],
  project: [TAGS.project],
  project_media: [TAGS.project],
  partner: [TAGS.partner],
  video: [TAGS.video],
  faq: [TAGS.faq],
  before_after: [TAGS.beforeAfter],
  stat: [TAGS.stat],
  process_step: [TAGS.processStep],
  page: [TAGS.page],
  page_section: [TAGS.page],
  navigation: [TAGS.navigation],
  site_settings: [TAGS.settings],
  seo: [TAGS.seo],
  // A media asset can be a service photo, a partner logo, a video poster or an
  // OG image. Nothing records which, so everything that can show a picture is
  // retired at once.
  media: [
    TAGS.service,
    TAGS.project,
    TAGS.partner,
    TAGS.video,
    TAGS.beforeAfter,
    TAGS.page,
    TAGS.settings,
    TAGS.seo,
  ],
  /** The backend's default when a change is not attributed to one model. */
  content: Object.values(TAGS),
};

/** Every tag, for the "revalidate everything" case. */
export const ALL_TAGS: Tag[] = Object.values(TAGS);

/**
 * Every public route pattern on the site.
 *
 * ── WHY PATHS AS WELL AS TAGS ────────────────────────────────────────────
 * A tag expires the DATA a page read. For a statically prerendered route that
 * is not enough on its own: the first request after the tag is retired still
 * serves the stored HTML and only re-renders behind it, so an editor who
 * publishes and refreshes once sees the old page and concludes nothing
 * happened. Expiring the route entry as well makes that first refresh the
 * fresh one, which is the entire promise of the panel (§30).
 *
 * ── WHY ALL OF THEM, EVERY TIME ──────────────────────────────────────────
 * Because almost every entity really does appear on almost every page: the
 * header and footer carry navigation, contact details and the service list on
 * all four routes. A precise map would be four lines of exceptions and one
 * future bug where somebody adds a component and forgets to update it. The
 * cost of over-invalidating is one re-render of a page nobody may request;
 * the cost of missing one is a page that is silently wrong until its ISR
 * window expires.
 *
 * `[locale]` and `[slug]` are route PATTERNS — `revalidatePath` with
 * `type: "page"` expires every page matching them, which is what makes one
 * entry cover `/uz` and `/ru`, and one cover every service.
 */
export const ROUTE_PATTERNS = [
  "/[locale]",
  "/[locale]/xizmatlar",
  "/[locale]/xizmatlar/[slug]",
  "/[locale]/biz-haqimizda",
] as const;

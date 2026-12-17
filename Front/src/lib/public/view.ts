import type {
  MediaRef,
  PublicBeforeAfter,
  PublicFaq,
  PublicNavItem,
  PublicPartner,
  PublicProcessStep,
  PublicProjectCard,
  PublicService,
  PublicServiceCard,
  PublicSettings,
  PublicStat,
  PublicVideo,
} from "./types";

/**
 * What the components actually receive.
 * ─────────────────────────────────────────────────────────────────────────
 * Django speaks snake_case and returns media as a nested object; the sections
 * were written against flat camelCase props and their animations index into
 * those props by name. Translating once, here, means:
 *
 *   · not one section had to be rewritten to change where its data comes from
 *   · a serializer field rename breaks ONE file instead of nine
 *   · nothing in `src/components` ever sees `main_image` or `thumbnail_url`
 *
 * This file is NOT server-only: client components import the types from it.
 * It therefore contains no fetching — only shapes and pure functions.
 */

/* ========================================================================= */
/* IMAGE                                                                      */
/* ========================================================================= */

export type ImageView = {
  url: string;
  width: number;
  height: number;
  alt: string;
  /** CSS `object-position`, from the focal point an editor set in the panel. */
  position: string;
};

/**
 * Intrinsic size is required by the layout, not optional.
 *
 * A missing width/height means the browser cannot reserve the box and the page
 * reflows as each file lands. Django records both at upload; the fallback below
 * only covers an asset stored before that existed, and 4:3 is the safest guess
 * for a photograph.
 */
export function toImage(media: MediaRef | null | undefined): ImageView | null {
  if (!media?.url) return null;
  return {
    url: media.url,
    width: media.width ?? 1600,
    height: media.height ?? 1200,
    alt: media.alt ?? "",
    position: `${clampPercent(media.focal_x)}% ${clampPercent(media.focal_y)}%`,
  };
}

const clampPercent = (value: number | undefined) =>
  Math.min(100, Math.max(0, Math.round(((value ?? 0.5) as number) * 100)));

/* ========================================================================= */
/* PARTNER                                                                    */
/* ========================================================================= */

export type PartnerView = {
  id: string;
  name: string;
  logo: string;
  width: number;
  height: number;
  shortDescription?: string;
  category?: string;
  website?: string;
  monochrome: boolean;
  logoScale?: number;
  logoMaxWidth?: string;
  logoMaxHeight?: string;
  row: string;
};

export function toPartner(row: PublicPartner): PartnerView {
  return {
    id: row.id,
    name: row.name,
    logo: row.logo!.url,
    // A logo tile fits the mark from its aspect ratio, so a square is the
    // safest unknown — it lands in the most conservative fit bucket rather
    // than the widest.
    width: row.logo?.width ?? 200,
    height: row.logo?.height ?? 200,
    shortDescription: row.description || undefined,
    category: row.category || undefined,
    website: row.website || undefined,
    monochrome: row.monochrome,
    logoScale: row.logo_scale ?? undefined,
    logoMaxWidth: row.logo_max_width ?? undefined,
    logoMaxHeight: row.logo_max_height ?? undefined,
    row: row.row,
  };
}

/* ========================================================================= */
/* SERVICE                                                                    */
/* ========================================================================= */

export type ServiceCardView = {
  id: string;
  slug: string;
  codeKey: string | null;
  number: string;
  layout: string;
  title: string;
  short: string;
  summary: string;
  image: ImageView | null;
  featured: boolean;
};

export type ServiceView = ServiceCardView & {
  description: string;
  inclusions: string[];
  objectTypes: string[];
  gallery: ImageView[];
};

export function toServiceCard(row: PublicServiceCard): ServiceCardView {
  return {
    id: row.id,
    slug: row.slug,
    codeKey: row.code_key,
    number: row.number,
    layout: row.layout,
    title: row.title,
    short: row.short_title || row.title,
    summary: row.summary,
    image: toImage(row.image),
    featured: row.featured,
  };
}

export function toService(row: PublicService): ServiceView {
  return {
    ...toServiceCard(row),
    description: row.description ?? "",
    inclusions: (row.inclusions ?? []).map((item) => item.title),
    objectTypes: (row.object_types ?? []).map((item) => item.title),
    gallery: (row.gallery ?? [])
      .map((item) => toImage(item.media))
      .filter((image): image is ImageView => image !== null),
  };
}

/* ========================================================================= */
/* PROJECT                                                                    */
/* ========================================================================= */

export type ProjectView = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  location: string;
  duration: string;
  cover: ImageView | null;
  serviceSlug: string | null;
  areaSqm: number | null;
  teamSize: number | null;
  date: string | null;
  featured: boolean;
};

export function toProject(row: PublicProjectCard): ProjectView {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    location: row.location,
    duration: row.duration,
    cover: toImage(row.cover),
    serviceSlug: row.service_slug,
    areaSqm: row.area_sqm,
    teamSize: row.team_size,
    date: row.project_date,
    featured: row.featured,
  };
}

/* ========================================================================= */
/* VIDEO                                                                      */
/* ========================================================================= */

export type VideoView = {
  id: string;
  platform: "youtube" | "instagram";
  title: string;
  description: string;
  /** Poster first, then whatever the platform derived. Never an embed. */
  poster: string | null;
  posterWidth: number | null;
  posterHeight: number | null;
  embedUrl: string;
  canonicalUrl: string;
  serviceSlug: string | null;
  featured: boolean;
};

export function toVideo(row: PublicVideo): VideoView {
  return {
    id: row.id,
    platform: row.platform,
    title: row.title,
    description: row.description,
    poster: row.poster?.url ?? row.thumbnail_url ?? null,
    posterWidth: row.poster?.width ?? null,
    posterHeight: row.poster?.height ?? null,
    embedUrl: row.embed_url,
    canonicalUrl: row.canonical_url,
    serviceSlug: row.service_slug,
    featured: row.featured,
  };
}

/* ========================================================================= */
/* FAQ / BEFORE-AFTER / STATS / PROCESS                                       */
/* ========================================================================= */

export type FaqView = { id: string; q: string; a: string; serviceSlug: string | null };

export const toFaq = (row: PublicFaq): FaqView => ({
  id: row.id,
  q: row.question,
  a: row.answer,
  serviceSlug: row.service_slug,
});

export type BeforeAfterView = {
  id: string;
  title: string;
  description: string;
  category: string;
  before: ImageView;
  after: ImageView;
  serviceSlug: string | null;
};

/** Callers filter incomplete pairs out first — see `getBeforeAfter`. */
export const toBeforeAfter = (row: PublicBeforeAfter): BeforeAfterView => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  before: toImage(row.before_image)!,
  after: toImage(row.after_image)!,
  serviceSlug: row.service_slug,
});

export type StatView = {
  id: string;
  display: string;
  label: string;
  countUp: number | null;
  suffix: string;
};

export const toStat = (row: PublicStat): StatView => ({
  id: row.id,
  display: row.value,
  label: row.label,
  countUp: row.count_to,
  suffix: row.suffix,
});

export type ProcessStepView = {
  id: string;
  number: string;
  title: string;
  description: string;
};

export const toProcessStep = (row: PublicProcessStep): ProcessStepView => ({
  id: row.id,
  number: row.number,
  title: row.title,
  description: row.description,
});

/* ========================================================================= */
/* NAVIGATION & SETTINGS                                                      */
/* ========================================================================= */

export type NavItemView = {
  label: string;
  href: string;
  newTab: boolean;
  children: NavItemView[];
};

export const toNavItem = (row: PublicNavItem): NavItemView => ({
  label: row.label,
  href: row.url,
  newTab: row.open_new_tab,
  children: (row.children ?? []).map(toNavItem),
});

/**
 * Contact details, ready to render.
 *
 * The `href` forms are built here rather than in six templates: a `tel:` needs
 * the spaces stripped and a `mailto:` does not, and getting that wrong in one
 * of six places produces a button that silently dials nothing.
 *
 * Every field can be empty — an admin who has not filled the phone in yet is a
 * valid state — so each consumer decides whether to render the element at all.
 */
export type ContactView = {
  companyName: string;
  phone: { display: string; href: string } | null;
  phoneSecondary: { display: string; href: string } | null;
  email: { display: string; href: string } | null;
  address: string;
  hours: string;
  social: { label: string; href: string }[];
};

export function toContact(settings: PublicSettings): ContactView {
  return {
    companyName: settings.company_name || "Clean Master",
    phone: tel(settings.phone_primary),
    phoneSecondary: tel(settings.phone_secondary),
    email: settings.email
      ? { display: settings.email, href: `mailto:${settings.email}` }
      : null,
    address: settings.address,
    hours: settings.working_hours,
    social: [
      { label: "Telegram", href: settings.telegram_url },
      { label: "Instagram", href: settings.instagram_url },
      { label: "YouTube", href: settings.youtube_url },
      { label: "Facebook", href: settings.facebook_url },
    ].filter((item) => Boolean(item.href)),
  };
}

const tel = (value: string) =>
  value ? { display: value, href: `tel:${value.replace(/[^\d+]/g, "")}` } : null;

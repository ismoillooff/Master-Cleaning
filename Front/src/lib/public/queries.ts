import "server-only";

import { cache } from "react";

import type { Locale } from "@/content";
import { fetchPublic, fetchPublicList } from "./client";
import { TAGS } from "./tags";
import {
  toBeforeAfter,
  toFaq,
  toNavItem,
  toPartner,
  toProcessStep,
  toProject,
  toService,
  toServiceCard,
  toStat,
  toVideo,
  type BeforeAfterView,
  type FaqView,
  type NavItemView,
  type PartnerView,
  type ProcessStepView,
  type ProjectView,
  type ServiceCardView,
  type ServiceView,
  type StatView,
  type VideoView,
} from "./view";
import type {
  PublicBeforeAfter,
  PublicFaq,
  PublicNavItem,
  PublicPage,
  PublicPartner,
  PublicProcessStep,
  PublicProjectCard,
  PublicSeo,
  PublicService,
  PublicServiceCard,
  PublicSettings,
  PublicStat,
  PublicVideo,
} from "./types";

/**
 * Every question the public website asks Django.
 * ─────────────────────────────────────────────────────────────────────────
 * One module, one list. A component calls `getPartners(locale)`; no component
 * anywhere builds a URL, picks a page size, chooses a cache tag or decides
 * what to do when the backend is down. That was the point of writing this
 * instead of letting thirty components each fetch for themselves — the rules
 * below are then true everywhere by construction rather than by review:
 *
 *   · published + enabled only — enforced server-side by `objects.live()`
 *   · already localised — `?lang=` resolves the _uz/_ru pair before it is sent
 *   · tagged — a publish in the admin retires exactly the right pages
 *   · never throws — a section without data renders as nothing, not a 500
 *
 * ── `cache()` VS THE FETCH CACHE ─────────────────────────────────────────
 * `React.cache` deduplicates within ONE render: the navbar and the footer both
 * want navigation, the CTA and the footer both want the phone number, and a
 * page that renders four of those should make one request, not four. The Next
 * fetch cache is the layer above, across requests, keyed by tag.
 */

const lang = (locale: Locale) => ({ lang: locale });

/* ========================================================================= */
/* GLOBAL — every page needs these                                            */
/* ========================================================================= */

/**
 * Contact details, brand assets, hero copy, marquee switches.
 *
 * ── THE FALLBACK IS A LIFEBOAT, NOT A SECOND SOURCE OF TRUTH ─────────────
 * When Django answers, its values win — always, with no merging. The object
 * below is used ONLY when the backend is unreachable, so a temporary outage
 * degrades the header to a site with no phone number rather than a crash.
 * Nothing here is a default that could quietly override an admin edit: if the
 * admin sets the phone to blank, Django returns blank and blank is rendered.
 */
export const getSettings = cache(async (locale: Locale): Promise<PublicSettings> => {
  const settings = await fetchPublic<PublicSettings>("/site-settings/", {
    tags: [TAGS.settings],
    query: lang(locale),
  });
  return settings ?? OFFLINE_SETTINGS;
});

const OFFLINE_SETTINGS: PublicSettings = {
  company_name: "Clean Master",
  phone_primary: "",
  phone_secondary: "",
  email: "",
  address: "",
  working_hours: "",
  telegram_url: "",
  instagram_url: "",
  youtube_url: "",
  facebook_url: "",
  default_seo_title: "",
  default_seo_description: "",
  logo: null,
  favicon: null,
  default_og_image: null,
  hero_enabled: true,
  hero_video_url: "",
  hero_poster: null,
  hero_title: "",
  hero_subtitle: "",
  hero_cta_label: "",
  footer_tagline: "",
  copyright: "",
  marquee_enabled: true,
  marquee_speed: "normal",
};

/**
 * The menu tree for one area.
 *
 * Returns `[]` rather than throwing when navigation is empty or Django is
 * down — the header then falls back to its built-in links (see `Navbar`),
 * because a site whose navigation vanishes is unusable in a way a site with
 * slightly stale navigation is not.
 */
export const getNavigation = cache(
  async (area: "header" | "footer", locale: Locale): Promise<NavItemView[]> => {
    const rows = await fetchPublicList<PublicNavItem>("/navigation/", {
      tags: [TAGS.navigation],
      query: { ...lang(locale), area },
    });
    return rows.map(toNavItem);
  },
);

/* ========================================================================= */
/* CONTENT                                                                    */
/* ========================================================================= */

export const getPartners = cache(async (locale: Locale): Promise<PartnerView[]> => {
  const rows = await fetchPublicList<PublicPartner>("/partners/", {
    tags: [TAGS.partner],
    query: lang(locale),
  });
  // A partner with no logo would render an empty tile in a strip whose whole
  // job is showing logos. Django refuses to PUBLISH one; this covers the row
  // whose image was deleted out from under it afterwards.
  return rows.filter((row) => row.logo?.url).map(toPartner);
});

export const getServices = cache(async (locale: Locale): Promise<ServiceCardView[]> => {
  const rows = await fetchPublicList<PublicServiceCard>("/services/", {
    tags: [TAGS.service],
    query: lang(locale),
  });
  return rows.map(toServiceCard);
});

export const getService = cache(
  async (slug: string, locale: Locale): Promise<ServiceView | null> => {
    const row = await fetchPublic<PublicService>(
      `/services/${encodeURIComponent(slug)}/`,
      { tags: [TAGS.service], query: lang(locale) },
    );
    return row ? toService(row) : null;
  },
);

export const getProjects = cache(async (locale: Locale): Promise<ProjectView[]> => {
  const rows = await fetchPublicList<PublicProjectCard>("/projects/", {
    tags: [TAGS.project],
    query: lang(locale),
  });
  return rows.map(toProject);
});

/**
 * The video library.
 *
 * `service` narrows to one service's videos — which is how a facade page shows
 * facade videos without anybody pasting a URL into a component (§15).
 */
export const getVideos = cache(
  async (locale: Locale, service?: string): Promise<VideoView[]> => {
    const rows = await fetchPublicList<PublicVideo>("/videos/", {
      tags: [TAGS.video],
      query: { ...lang(locale), service },
    });
    return rows.map(toVideo);
  },
);

export const getFaqs = cache(
  async (locale: Locale, service?: string): Promise<FaqView[]> => {
    const rows = await fetchPublicList<PublicFaq>("/faqs/", {
      tags: [TAGS.faq],
      query: { ...lang(locale), service },
    });
    return rows.map(toFaq);
  },
);

export const getBeforeAfter = cache(
  async (locale: Locale, service?: string): Promise<BeforeAfterView[]> => {
    const rows = await fetchPublicList<PublicBeforeAfter>("/before-after/", {
      tags: [TAGS.beforeAfter],
      query: { ...lang(locale), service },
    });
    // Django refuses to publish a half-finished pair; this covers the one whose
    // image was deleted afterwards. Showing one side of a before/after is worse
    // than showing neither.
    return rows
      .filter((row) => row.before_image?.url && row.after_image?.url)
      .map(toBeforeAfter);
  },
);

export const getStats = cache(async (locale: Locale): Promise<StatView[]> => {
  const rows = await fetchPublicList<PublicStat>("/stats/", {
    tags: [TAGS.stat],
    query: lang(locale),
  });
  return rows.map(toStat);
});

export const getProcessSteps = cache(
  async (locale: Locale): Promise<ProcessStepView[]> => {
    const rows = await fetchPublicList<PublicProcessStep>("/process-steps/", {
      tags: [TAGS.processStep],
      query: lang(locale),
    });
    return rows.map(toProcessStep);
  },
);

/**
 * An editable page and its sections, by slug.
 *
 * Used for the parts of About the admin owns. A page that does not exist
 * returns null and the caller keeps its built-in copy, so adding the row later
 * is what switches the page over — no deploy, no code change.
 */
export const getPage = cache(
  async (slug: string, locale: Locale): Promise<PublicPage | null> =>
    fetchPublic<PublicPage>(`/pages/${encodeURIComponent(slug)}/`, {
      tags: [TAGS.page],
      query: lang(locale),
    }),
);

/**
 * SEO for a route that owns no content row.
 *
 * `path` is locale-free — `/`, `/xizmatlar` — because `/uz/aloqa` and
 * `/ru/aloqa` are one page in two languages.
 */
export const getSeo = cache(
  async (path: string, locale: Locale): Promise<PublicSeo | null> =>
    fetchPublic<PublicSeo>("/seo/", { tags: [TAGS.seo], query: { ...lang(locale), path } }),
);

/* ========================================================================= */
/* COMPOSED                                                                   */
/* ========================================================================= */

/**
 * Everything the shell needs, in parallel.
 *
 * The header and the footer between them want navigation for two areas and
 * the settings row. Fetched together rather than one after another, because
 * three sequential round trips to Django is three times the latency for data
 * that has no dependency on each other (§54, §55).
 */
export const getShell = cache(async (locale: Locale) => {
  const [settings, header, footer] = await Promise.all([
    getSettings(locale),
    getNavigation("header", locale),
    getNavigation("footer", locale),
  ]);
  return { settings, header, footer };
});

/**
 * One service page's whole payload, in parallel.
 *
 * A service page shows the service, its FAQ, its videos and its before/after
 * pairs. Fetched as one wave on the server — the alternative, four components
 * each fetching in a `useEffect`, is a waterfall the visitor watches happen.
 */
export const getServicePage = cache(async (slug: string, locale: Locale) => {
  const [service, faqs, videos, beforeAfter] = await Promise.all([
    getService(slug, locale),
    getFaqs(locale, slug),
    getVideos(locale, slug),
    getBeforeAfter(locale, slug),
  ]);
  return { service, faqs, videos, beforeAfter };
});

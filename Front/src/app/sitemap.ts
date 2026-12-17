import type { MetadataRoute } from "next";
import { company } from "@/content/company";
import { locales } from "@/content";

/**
 * Every indexable URL, in both languages, each declaring the other as its
 * alternate. Generated from the same `locales` list the router uses, so a
 * third language would appear here without anyone remembering to add it.
 */
const PAGES = [
  { path: "", priority: 1 },
  { path: "/xizmatlar", priority: 0.9 },
  // Below the services page: it converts less, but it is what a corporate
  // buyer reads before deciding whether to enquire at all.
  { path: "/biz-haqimizda", priority: 0.8 },
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return locales.flatMap((locale) =>
    PAGES.map((page) => ({
      url: `${company.siteUrl}/${locale}${page.path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      // Uzbek is the default locale and the primary market; the Russian
      // mirror is ranked a step below rather than competing with it.
      priority: locale === "uz" ? page.priority : page.priority - 0.1,
      alternates: {
        languages: {
          uz: `${company.siteUrl}/uz${page.path}`,
          ru: `${company.siteUrl}/ru${page.path}`,
        },
      },
    })),
  );
}

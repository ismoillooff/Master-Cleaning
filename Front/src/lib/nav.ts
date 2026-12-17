import type { Locale } from "@/content";

/**
 * Turns a dictionary nav entry into a real href.
 *
 * The dictionaries store locale-free paths — `/xizmatlar`, `/#outsourcing` —
 * because a label and its destination belong together, but the language does
 * not belong in the content file. Every route on this site is nested under
 * `/[locale]`, so the prefix is added here, once, for both the header and the
 * footer.
 *
 * The reason the anchors are stored as `/#id` rather than `#id`: the site now
 * has more than one page. A bare `#outsourcing` in the footer of the services
 * page scrolls to whatever happens to carry that id there, or to nothing at
 * all — which is the definition of dead navigation.
 */
export function navHref(locale: Locale, href: string): string {
  if (/^(https?:|mailto:|tel:)/.test(href)) return href;
  // `/#id` → `/uz#id`, not `/uz/#id`: same destination, one less redirect
  // hop through the trailing-slash normaliser.
  if (href.startsWith("/#")) return `/${locale}${href.slice(1)}`;
  if (href === "/") return `/${locale}`;
  return `/${locale}${href}`;
}

/** The in-page anchor a nav entry points at, or null when it is a route. */
export function navAnchor(href: string): string | null {
  const i = href.indexOf("#");
  return i === -1 ? null : href.slice(i + 1);
}

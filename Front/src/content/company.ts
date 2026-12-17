/**
 * The facts about the company that are NOT admin-managed.
 * ─────────────────────────────────────────────────────────────────────────
 * ── WHAT LEFT THIS FILE, AND WHY ─────────────────────────────────────────
 * The phone numbers, e-mail, street address, working hours and social links
 * used to live here. They now live in Django's site settings row and reach
 * the page through `getSettings()` → `toContact()`.
 *
 * They had to leave. A phone number in this file and a phone number in the
 * admin panel are two sources of truth, and the one an editor can change is
 * the one that would have been ignored — the exact "admin says it saved, the
 * website disagrees" failure the CMS exists to prevent. There is deliberately
 * no fallback copy of them here: if Django has no phone number, the site shows
 * no phone number, and that is a content problem with an obvious fix rather
 * than a stale constant nobody can find.
 *
 * ── WHAT STAYS, AND WHY ──────────────────────────────────────────────────
 * Everything below is either deployment configuration or a structured-data
 * fact the CMS has no field for. None of it changes when an editor publishes:
 *
 *   · `siteUrl` — where this build is deployed. An environment fact.
 *   · `name` / `legalName` — the brand as it appears in metadata templates
 *     and JSON-LD identifiers. The DISPLAYED company name comes from
 *     `settings.company_name`; this is the build-time default for contexts
 *     that render before any fetch (robots.txt, the sitemap).
 *   · `foundedYear`, `geo`, and the administrative parts of the address —
 *     schema.org wants `addressLocality`, `addressRegion`, `postalCode` and
 *     coordinates as separate fields. Django stores the address as one
 *     editable line, which becomes `streetAddress`; the rest are not
 *     editorial content and would only ever be wrong if the office moved.
 */

export const company = {
  name: "Clean Master",
  legalName: "Clean Master",
  foundedYear: 2018,
  yearsOfExperience: 7,

  // TODO(client): production domain
  siteUrl: "https://cleanmaster.uz",

  /**
   * The administrative envelope around `settings.address`.
   *
   * The street line itself is admin-managed and is NOT here — see the note
   * above. These are the fields schema.org asks for separately.
   */
  address: {
    city: "Toshkent",
    region: "Toshkent shahri",
    country: "UZ",
    countryName: "O'zbekiston",
    postalCode: "100000",
  },

  // Approximate coordinates of Tashkent city centre.
  // TODO(client): replace with the real office coordinates.
  geo: {
    latitude: 41.311081,
    longitude: 69.240562,
  },
} as const;

export type Company = typeof company;

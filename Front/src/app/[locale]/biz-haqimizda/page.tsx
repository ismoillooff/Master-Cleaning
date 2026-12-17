import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getDictionary, isLocale, type Locale } from "@/content";
import { company } from "@/content/company";
import {
  getPage,
  getPartners,
  getProcessSteps,
  getSeo,
  getServices,
  getShell,
} from "@/lib/public/queries";
import { toContact } from "@/lib/public/view";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { StructuredData } from "@/components/seo/StructuredData";

import { AboutHero } from "@/components/about/AboutHero";
import { AboutStory } from "@/components/about/AboutStory";
import { AboutScale } from "@/components/about/AboutScale";
import { AboutCapability } from "@/components/about/AboutCapability";
import { AboutTeam } from "@/components/about/AboutTeam";
import { AboutControl } from "@/components/about/AboutControl";
import { AboutOutsourcing } from "@/components/about/AboutOutsourcing";
import { AboutValues } from "@/components/about/AboutValues";
import { AboutCta } from "@/components/about/AboutCta";
import { Process } from "@/components/sections/Process";
import { Equipment } from "@/components/sections/Equipment";
import { Partners } from "@/components/sections/Partners";

/** Per request — see the note on the homepage for why nothing here is static. */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const t = getDictionary(locale);
  const url = `${company.siteUrl}/${locale}/biz-haqimizda`;

  // The page row's own SEO first, then the route's SEO record, then the
  // dictionary. Three sources sounds like two too many; it is one chain, and
  // each link is the natural owner of the one below it (§26).
  const [page, seo] = await Promise.all([
    getPage("biz-haqimizda", locale),
    getSeo("/biz-haqimizda", locale),
  ]);
  const title = page?.seo_title || seo?.title || t.aboutPage.meta.title;
  const description =
    page?.meta_description || seo?.description || t.aboutPage.meta.description;

  return {
    // The layout's template appends "— Clean Master", so the title stays a
    // description of the page rather than repeating the brand twice.
    title,
    description,
    alternates: {
      canonical: seo?.canonical_url || url,
      languages: {
        "uz-UZ": `${company.siteUrl}/uz/biz-haqimizda`,
        "ru-RU": `${company.siteUrl}/ru/biz-haqimizda`,
        "x-default": `${company.siteUrl}/uz/biz-haqimizda`,
      },
    },
    robots:
      (page && !page.robots_index) || (seo && !seo.robots_index)
        ? { index: false, follow: true }
        : undefined,
    openGraph: {
      type: "website",
      siteName: company.name,
      title: `${title} — ${company.name}`,
      description,
      url,
      locale: locale === "ru" ? "ru_RU" : "uz_UZ",
      alternateLocale: locale === "ru" ? ["uz_UZ"] : ["ru_RU"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${company.name}`,
      description,
    },
  };
}

/**
 * About page.
 *
 * ── THE ARGUMENT, IN ORDER ───────────────────────────────────────────────
 * A generic about page is a hero, a mission, three cards, five values and a
 * row of portraits. It is generic because it is a list of assertions. This
 * one is built as a sequence in which each section is the evidence for the
 * one before it:
 *
 *   EXPERIENCE  the hero states it, dated, with a photograph of the work
 *   SYSTEM      "cleaning is a system" — and the four kinds of work it covers
 *   SCALE       the figures, each with the qualification it needs
 *   CAPABILITY  the scale, shown at scale
 *   PEOPLE      who does it, and what happens to them before they arrive
 *   CONTROL     who is answerable, and what is verified before handover
 *   PROCESS     the five official steps, in the order they happen
 *   EQUIPMENT   what the work is done with
 *   CAPACITY    how many people can be put on a contract, and in what roles
 *   PRINCIPLES  the whole thing restated in five words
 *   TRUST       the companies that have signed
 *   ACTION      the enquiry
 *
 * ── WHAT IS REUSED, AND WHY ──────────────────────────────────────────────
 * Process, Equipment and Partners are rendered from the same components the
 * homepage uses, with only their section numbers (and, for the roster, its
 * heading) overridden. That is deliberate: the five working steps, the
 * machinery and the partner list are single company facts, and a second copy
 * of any of them is a second thing that can drift out of date. It is the same
 * reasoning that has the services page reuse the before/after slider.
 *
 * Everything else is written for this page, because the homepage's versions
 * answer a different question — its stats row is a glance, this one carries
 * footnotes; its outsourcing section sells, this one states capacity.
 *
 * ── MOTION RHYTHM ────────────────────────────────────────────────────────
 * hero MEDIUM · story MEDIUM · scale LOW-MEDIUM · capability MEDIUM-HIGH ·
 * team MEDIUM · control MEDIUM-HIGH · process MEDIUM · equipment MEDIUM ·
 * outsourcing HIGH · values LOW · partners MEDIUM · CTA HIGH.
 *
 * Two peaks with a trough between them, and one dark field — the control
 * section — rather than two. Nothing is pinned.
 *
 * ── WHAT IS NOT ON THIS PAGE, ON PURPOSE ─────────────────────────────────
 * No founding-story timeline, no certificates, no awards, no client names, no
 * headcount, no completed-project count, no team portraits with names. None
 * of that has been supplied, and every one of them is a claim a visitor can
 * check. See the notes in `content/uz.ts`.
 */
export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const t = getDictionary(locale as Locale);

  // Read on the server and passed down, exactly as the homepage does it — the
  // marquee stays a pure client component that knows nothing about the CMS.
  const [shell, partners, services, processSteps] = await Promise.all([
    getShell(locale as Locale),
    getPartners(locale as Locale),
    getServices(locale as Locale),
    getProcessSteps(locale as Locale),
  ]);
  const contact = toContact(shell.settings);

  return (
    <>
      {/* The same LocalBusiness graph the homepage emits, pointed at this
          URL. Every field in it is already verified company data; nothing is
          added here, because there is nothing further that has been. */}
      <StructuredData
        t={t}
        locale={locale as Locale}
        contact={contact}
        services={services}
      />
      <Navbar
        t={t}
        locale={locale as Locale}
        links={shell.header}
        contact={contact}
      />

      <main id="main">
        <AboutHero t={t} locale={locale as Locale} />
        <AboutStory t={t} />
        <AboutScale t={t} />
        <AboutCapability t={t} />
        <AboutTeam t={t} />
        <AboutControl t={t} />

        {/* The five steps are the same five steps as the homepage and the
            services page — they are how the company works, not how one page
            describes it. Only the index differs. */}
        <Process t={t} index={t.aboutPage.process.index} steps={processSteps} />
        <Equipment t={t} index={t.aboutPage.equipment.index} />

        <AboutOutsourcing t={t} />
        <AboutValues t={t} />

        {/* Renders nothing until real partners exist in the CMS, so this page
            can never show an empty trust strip. */}
        <Partners
          t={t}
          partners={partners}
          label={t.aboutPage.partners.label}
          enabled={shell.settings.marquee_enabled}
        />

        <AboutCta t={t} locale={locale as Locale} contact={contact} />
      </main>

      <Footer
        t={t}
        locale={locale as Locale}
        contact={contact}
        nav={shell.footer.length > 0 ? shell.footer : shell.header}
        services={services}
        tagline={shell.settings.footer_tagline || t.footer.tagline}
        copyright={shell.settings.copyright}
      />
    </>
  );
}

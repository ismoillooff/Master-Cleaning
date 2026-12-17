import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getDictionary, isLocale, type Locale } from "@/content";
import { company } from "@/content/company";
import {
  getBeforeAfter,
  getFaqs,
  getProcessSteps,
  getSeo,
  getServices,
  getShell,
} from "@/lib/public/queries";
import { toContact } from "@/lib/public/view";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ServicesJsonLd } from "@/components/seo/ServicesJsonLd";

import { ServicesHero } from "@/components/services/ServicesHero";
import { ServiceIndex } from "@/components/services/ServiceIndex";
import { ServiceGeneral } from "@/components/services/ServiceGeneral";
import { ServicePostConstruction } from "@/components/services/ServicePostConstruction";
import { ServiceFacade } from "@/components/services/ServiceFacade";
import { ServiceMarble } from "@/components/services/ServiceMarble";
import { ServiceFloor } from "@/components/services/ServiceFloor";
import { ServiceConstruction } from "@/components/services/ServiceConstruction";
import { ServicesOutsourcing } from "@/components/services/ServicesOutsourcing";
import { ServiceStandards } from "@/components/services/ServiceStandards";
import { Process } from "@/components/sections/Process";
import { ObjectTypes } from "@/components/services/ObjectTypes";
import { ServicesProof } from "@/components/services/ServicesProof";
import { VideoLibrary } from "@/components/sections/VideoLibrary";
import { Faq } from "@/components/services/Faq";
import { ServicesCta } from "@/components/services/ServicesCta";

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
  const url = `${company.siteUrl}/${locale}/xizmatlar`;

  // Django's SEO record for this route wins when one exists; the dictionary is
  // the fallback for a site that has not filled it in. One `getSeo` call per
  // page, always with the locale-free path (§26).
  const seo = await getSeo("/xizmatlar", locale);
  const title = seo?.title || t.servicesPage.meta.title;
  const description = seo?.description || t.servicesPage.meta.description;

  return {
    // The layout's template appends "— Clean Master", so the title stays a
    // description of the page rather than repeating the brand twice.
    title,
    description,
    alternates: {
      canonical: seo?.canonical_url || url,
      languages: {
        "uz-UZ": `${company.siteUrl}/uz/xizmatlar`,
        "ru-RU": `${company.siteUrl}/ru/xizmatlar`,
        "x-default": `${company.siteUrl}/uz/xizmatlar`,
      },
    },
    robots: seo && !seo.robots_index ? { index: false, follow: true } : undefined,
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
 * Services page.
 *
 * ── WHY THIS IS NOT A GRID OF CARDS ──────────────────────────────────────
 * Seven services rendered as seven identical cards tells a visitor that all
 * seven are the same kind of thing, which is the one claim that is certainly
 * false: a facade wash and a marble polish share a client and nothing else.
 * So each service is given the shape that carries its own proof — height for
 * the facade, a before and an after for post-renovation, three frames for the
 * machinery that floors need — and the layouts alternate so no two adjacent
 * sections read the same way. `services.ts` records which shape belongs to
 * which service; the sections below implement them.
 *
 * ── MOTION RHYTHM ────────────────────────────────────────────────────────
 * hero MEDIUM · index LOW · assembly HIGH · general MEDIUM · post-renovation
 * MEDIUM-HIGH · facade HIGH · marble MEDIUM · floor MEDIUM · construction
 * MEDIUM · outsourcing HIGH · standards LOW · process MEDIUM · object types
 * LOW · proof LOW · faq LOW · CTA MEDIUM-HIGH.
 *
 * Two peaks, two troughs, and nothing pinned except the facade — which is the
 * only section whose subject is literally vertical.
 */
export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const t = getDictionary(locale as Locale);

  // One wave, on the server. Four sections of this page are Django-backed and
  // none of them fetches for itself — see `getShell` for why the two shell
  // reads are one call (§8, §54, §56).
  const [shell, services, faqs, beforeAfter, processSteps] = await Promise.all([
    getShell(locale),
    getServices(locale),
    getFaqs(locale),
    getBeforeAfter(locale),
    getProcessSteps(locale),
  ]);
  const contact = toContact(shell.settings);

  return (
    <>
      <ServicesJsonLd
        t={t}
        locale={locale}
        companyName={contact.companyName}
        // The detail sections below still carry their authored copy, so the
        // structured data describes what the CARDS say — which is the part
        // that is admin-managed and therefore the part that can drift.
        services={services.map((s) => ({
          ...s,
          description: s.summary,
          inclusions: [],
          objectTypes: [],
          gallery: [],
        }))}
        faqs={faqs}
      />
      <Navbar t={t} locale={locale} links={shell.header} contact={contact} />

      <main id="main">
        <ServicesHero t={t} />
        {/* The index IS the assembly. Two sections listing the same seven
            names — one to navigate, one to watch snap into place — is the
            page repeating itself, so the scatter-to-aligned move belongs to
            the list the reader actually uses. */}
        <ServiceIndex t={t} />

        {/* The detail run. Six services, six layouts, one numbering. */}
        <ServiceGeneral t={t} />
        <ServicePostConstruction t={t} />
        <ServiceFacade t={t} />
        <ServiceMarble t={t} />
        <ServiceFloor t={t} />
        <ServiceConstruction t={t} />

        <ServicesOutsourcing t={t} locale={locale} />

        <ServiceStandards t={t} />
        {/* The five steps are the same five steps as the homepage — they are
            how the company works, not how one page describes it. Reused
            rather than restated; only the index number differs. */}
        <Process t={t} index="09" steps={processSteps} />
        <ObjectTypes t={t} />
        <ServicesProof t={t} pairs={beforeAfter} />
        {/* Video after the before/after, not before it. The slider answers
            "what changes"; the footage answers "how" — and that second
            question only exists once the first has been settled. It is also
            the last thing shown before the FAQ, so the page ends its evidence
            on movement rather than on a still. Renders nothing at all until
            an editor publishes a video in the admin panel. */}
        <VideoLibrary t={t} locale={locale as Locale} contact={contact} />
        <Faq t={t} items={faqs} />
        <ServicesCta t={t} locale={locale} contact={contact} />
      </main>

      <Footer
        t={t}
        locale={locale}
        contact={contact}
        nav={shell.footer.length > 0 ? shell.footer : shell.header}
        services={services}
        tagline={shell.settings.footer_tagline || t.footer.tagline}
        copyright={shell.settings.copyright}
      />
    </>
  );
}

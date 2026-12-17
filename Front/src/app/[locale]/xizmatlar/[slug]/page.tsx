import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getDictionary, isLocale, type Locale } from "@/content";
import { company } from "@/content/company";
import { IMAGES } from "@/content/images";
import { getServicePage, getServices, getShell } from "@/lib/public/queries";
import { toContact } from "@/lib/public/view";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Figure } from "@/components/media/Figure";
import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { BeforeAfter } from "@/components/sections/BeforeAfter";
import { VideoLibrary } from "@/components/sections/VideoLibrary";
import { Faq } from "@/components/services/Faq";
import { ServicesCta } from "@/components/services/ServicesCta";

/**
 * One service, from Django.
 * ─────────────────────────────────────────────────────────────────────────
 * ── WHY THIS ROUTE EXISTS ────────────────────────────────────────────────
 * The services index is a fixed editorial page: seven hand-built sections,
 * each shaped around the proof its service can offer. It is the right page for
 * the seven services the company launched with, and it cannot grow — an eighth
 * service published in the admin panel has no hand-written section to appear
 * in.
 *
 * This route is what makes the catalogue actually admin-managed (§13). Every
 * published service gets a page whose title, image, description, inclusions,
 * gallery, FAQ, videos and before/after pairs come from its own record. Publish
 * a service, and its page exists; edit it, and the page changes.
 *
 * ── COMPOSED SERVER-SIDE ─────────────────────────────────────────────────
 * The service, its FAQ, its videos and its before/after pairs are one parallel
 * wave (`getServicePage`), not four client fetches racing each other (§56).
 */

/**
 * Per request — see the note on the homepage for why nothing here is static.
 *
 * There is no `generateStaticParams` either, and that is the same decision
 * seen from the other side: the set of services is editorial and changes
 * without a deploy, so enumerating it at build time would only ever be a
 * snapshot of the catalogue on the day it shipped.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const service = (await getServicePage(slug, locale)).service;
  if (!service) return {};

  const url = `${company.siteUrl}/${locale}/xizmatlar/${slug}`;
  const description = service.summary || service.description.slice(0, 180);

  return {
    title: service.title,
    description,
    alternates: {
      canonical: url,
      languages: {
        "uz-UZ": `${company.siteUrl}/uz/xizmatlar/${slug}`,
        "ru-RU": `${company.siteUrl}/ru/xizmatlar/${slug}`,
        "x-default": `${company.siteUrl}/uz/xizmatlar/${slug}`,
      },
    },
    openGraph: {
      type: "website",
      title: service.title,
      description,
      url,
      locale: locale === "ru" ? "ru_RU" : "uz_UZ",
      images: service.image ? [{ url: service.image.url }] : undefined,
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const t = getDictionary(locale as Locale);

  const [shell, page, services] = await Promise.all([
    getShell(locale as Locale),
    getServicePage(slug, locale as Locale),
    getServices(locale as Locale),
  ]);

  // Unpublished, archived or never existed — all the same 404 to a visitor,
  // which is the point: an unpublished service must be indistinguishable from
  // one that does not exist (§5).
  const { service, faqs, videos, beforeAfter } = page;
  if (!service) notFound();

  const contact = toContact(shell.settings);

  return (
    <>
      <Navbar t={t} locale={locale as Locale} links={shell.header} contact={contact} />

      <main id="main">
        <article>
          <header className="section-y pt-32 md:pt-40">
            <div className="shell">
              <Reveal variant="fade">
                <Link
                  href={`/${locale}/xizmatlar`}
                  className="t-label inline-flex items-center gap-2 text-muted transition-colors hover:text-ink"
                >
                  <span aria-hidden="true">←</span>
                  {t.servicesPage.hero.eyebrow}
                </Link>
              </Reveal>

              <SectionHead
                index={service.number}
                label={service.short}
                lines={[service.title]}
                lead={service.summary}
                align="between"
              />
            </div>
          </header>

          {service.image && (
            <Reveal variant="clip" className="shell">
              <Figure
                slot={IMAGES.svcGeneral}
                cms={service.image}
                alt={service.title}
                sizes="100vw"
                priority
                className="w-full rounded-[24px] aspect-[16/9]"
              />
            </Reveal>
          )}

          {service.description && (
            <section className="section-y">
              <div className="shell">
                <Reveal variant="up">
                  {/* Sanitised on save by Django's whitelist (§106): an editor
                      may format a paragraph, not inject a script. */}
                  <div
                    className="t-body mx-auto max-w-3xl [&_a]:underline [&_h3]:t-h3 [&_h3]:mt-10 [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-4 [&_ul]:mt-4"
                    dangerouslySetInnerHTML={{ __html: service.description }}
                  />
                </Reveal>
              </div>
            </section>
          )}

          {service.inclusions.length > 0 && (
            <section className="section-y bg-mist">
              <div className="shell">
                <SectionHead
                  label={t.servicesPage.inclusionsLabel}
                  lines={[service.title]}
                  align="between"
                />
                <ul className="mt-12 grid gap-x-10 gap-y-4 border-t border-rule-strong pt-8 sm:grid-cols-2">
                  {service.inclusions.map((item) => (
                    <li key={item} className="flex gap-3 text-[1.0625rem] leading-[1.5]">
                      <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {service.gallery.length > 0 && (
            <section className="section-y">
              <div className="shell">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {service.gallery.map((image, i) => (
                    <Reveal key={image.url} variant={i % 2 === 0 ? "left" : "right"}>
                      <Figure
                        slot={IMAGES.svcGeneral}
                        cms={image}
                        alt={service.title}
                        sizes="(max-width: 640px) 100vw, 33vw"
                        className="w-full rounded-[16px] aspect-[4/3]"
                      />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Each of these renders nothing when the admin has published none
              for this service — the page ends earlier rather than showing a
              heading over an empty grid (§34). */}
          {beforeAfter.length > 0 && (
            <BeforeAfter
              t={t}
              pairs={beforeAfter}
              index={t.servicesPage.proof.index}
              label={t.servicesPage.proof.label}
              lines={t.servicesPage.proof.heading}
            />
          )}

          {videos.length > 0 && (
            <VideoLibrary
              t={t}
              locale={locale as Locale}
              service={slug}
              contact={contact}
            />
          )}

          <Faq t={t} items={faqs} />
        </article>

        <ServicesCta t={t} locale={locale as Locale} contact={contact} />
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

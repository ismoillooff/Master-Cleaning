import { notFound } from "next/navigation";

import { getDictionary, isLocale } from "@/content";
import {
  getBeforeAfter,
  getPartners,
  getProcessSteps,
  getProjects,
  getServices,
  getShell,
  getStats,
} from "@/lib/public/queries";
import { toContact } from "@/lib/public/view";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { StructuredData } from "@/components/seo/StructuredData";

import { Hero } from "@/components/sections/Hero";
import { Partners } from "@/components/sections/Partners";
import { Trust } from "@/components/sections/Trust";
import { Services } from "@/components/sections/Services";
import { Showcase } from "@/components/sections/Showcase";
import { BeforeAfter } from "@/components/sections/BeforeAfter";
import { LargeScale } from "@/components/sections/LargeScale";
import { Outsourcing } from "@/components/sections/Outsourcing";
import { Industries } from "@/components/sections/Industries";
import { Process } from "@/components/sections/Process";
import { Equipment } from "@/components/sections/Equipment";
import { WhyUs } from "@/components/sections/WhyUs";
import { Projects } from "@/components/sections/Projects";
import { FinalCta } from "@/components/sections/FinalCta";

/**
 * Rendered per request, not from a stored HTML cache.
 * ─────────────────────────────────────────────────────────────────────────
 * ── WHY NOT STATIC ───────────────────────────────────────────────────────
 * It was, and the CMS could not keep its promise that way. On-demand
 * invalidation from a route handler is stale-while-revalidate: the first
 * request after a publish still gets the stored HTML and the rebuild happens
 * behind it. An editor who publishes, switches tabs and refreshes therefore
 * sees the OLD page and concludes the panel is broken — the one failure this
 * whole migration exists to prevent.
 *
 * ── WHAT IT COSTS, AND WHY THAT IS FINE ──────────────────────────────────
 * The HTML is composed on every request instead of being replayed. The data
 * behind it is NOT re-derived: Django serves these endpoints from its own
 * response cache, invalidated by the same publish, so a render is a handful
 * of millisecond-scale local calls made in parallel. Server rendering — and
 * with it the SEO and the stable first paint — is unchanged; only the
 * memoised HTML is gone.
 */
export const dynamic = "force-dynamic";

/**
 * The homepage.
 *
 * ── ONE WAVE OF READS, ON THE SERVER ─────────────────────────────────────
 * Everything the page needs is fetched here, in parallel, and passed down as
 * props. No section fetches for itself: thirteen sections each opening their
 * own request would be thirteen round trips in series, and any of them doing
 * it in a `useEffect` would replace a rendered section with a spinner and lose
 * the SEO that server rendering is for.
 *
 * ── DJANGO OWNS THE CONTENT, THIS FILE OWNS NOTHING ──────────────────────
 * Partners, services, projects, stats, process steps, before/after pairs,
 * navigation and every contact detail come from the admin panel. The motion
 * choreography below — which section is cinematic, which is quiet, what
 * follows what — stays in code, because it is design, not content (§4, §38).
 */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const t = getDictionary(locale);

  const [shell, partners, services, projects, stats, processSteps, beforeAfter] =
    await Promise.all([
      getShell(locale),
      getPartners(locale),
      getServices(locale),
      getProjects(locale),
      getStats(locale),
      getProcessSteps(locale),
      getBeforeAfter(locale),
    ]);

  const contact = toContact(shell.settings);

  return (
    <>
      <StructuredData t={t} locale={locale} contact={contact} services={services} />
      <Navbar t={t} locale={locale} links={shell.header} contact={contact} />

      <main id="main">
        {/* Motion rhythm, section by section: cinematic → medium → minimal →
            left/right editorial → sticky → proof → cinematic → dark immersive
            → typographic drift → controlled progress → parallax → editorial →
            one large blue transformation. No two neighbours behave alike.

            Partners is the step down out of the hero: the logos keep moving
            while the figures below settle, so the page loses its cinematic
            energy over two sections instead of dropping it in one.
            It renders nothing until the admin publishes a partner, and the
            hero then hands straight to Trust, which carries the same
            `data-hero-next` marker. */}
        <Hero t={t} settings={shell.settings} />
        <Partners t={t} partners={partners} enabled={shell.settings.marquee_enabled} />
        <Trust t={t} stats={stats} />
        <Services t={t} locale={locale} services={services} />
        <Showcase t={t} />
        <BeforeAfter t={t} pairs={beforeAfter} />
        <LargeScale t={t} />
        <Outsourcing t={t} />
        <Industries t={t} />
        <Process t={t} steps={processSteps} />
        <Equipment t={t} />
        <WhyUs t={t} />
        <Projects t={t} projects={projects} />
        <FinalCta t={t} locale={locale} contact={contact} />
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

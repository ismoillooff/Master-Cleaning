import Link from "next/link";
import { LogoMark } from "@/components/brand/LogoMark";
import { BrandCircle } from "@/components/brand/BrandCircle";
import { navHref } from "@/lib/nav";
import type { ContactView, NavItemView, ServiceCardView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Footer.
 *
 * The brand sphere returns here as a partially clipped arc bleeding past the
 * bottom edge — an echo of the hero rather than a second full sphere, which
 * would spend the page's one memorable object twice.
 *
 * ── EVERY FACT HERE IS ADMIN-MANAGED ─────────────────────────────────────
 * Links, service names, phone, e-mail, hours, address and socials all arrive
 * as props from a server component that read them from Django. The footer
 * fetches nothing and defaults nothing: a blank phone number means the admin
 * left it blank, and the row simply does not render.
 */
export function Footer({
  t,
  locale,
  contact,
  nav,
  services,
  tagline,
  copyright,
}: {
  t: Dictionary;
  locale: Locale;
  contact: ContactView;
  nav: NavItemView[];
  services: ServiceCardView[];
  tagline: string;
  copyright: string;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="relative isolate overflow-hidden bg-ink text-white">
      {/* The brand circle a third and final time — flat, bleeding out of the
          bottom edge so it is never a complete floating ball. */}
      <BrandCircle
        variant="solid"
        className="absolute -bottom-[48%] left-1/2 -z-10 w-[min(118vw,1080px)] -translate-x-1/2 bg-blue/12"
      />
      <BrandCircle
        variant="outline"
        className="absolute -bottom-[52%] left-1/2 -z-10 w-[min(110vw,1000px)] -translate-x-1/2 border-white/10"
      />

      <div className="shell">
        <div className="flex flex-col gap-8 border-b border-rule-invert py-14 md:flex-row md:items-end md:justify-between md:py-20">
          <div>
            <LogoMark tone="white" />
            <p className="t-lead mt-6 max-w-sm text-white/60">{tagline}</p>
          </div>

          <a
            href="#main"
            className="t-label group inline-flex items-center gap-2.5 self-start text-white/60 transition-colors hover:text-white md:self-end"
          >
            {t.footer.backToTop}
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5">
              <path d="M8 13.5v-11M3.5 7 8 2.5 12.5 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            </svg>
          </a>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-12 py-14 md:grid-cols-4 md:py-20">
          <nav aria-label={t.footer.navHeading}>
            <h2 className="t-label text-white/45">{t.footer.navHeading}</h2>
            <ul className="mt-6 space-y-3.5">
              {nav.map((link) => (
                <li key={link.href}>
                  <Link
                    href={navHref(locale, link.href)}
                    target={link.newTab ? "_blank" : undefined}
                    rel={link.newTab ? "noreferrer noopener" : undefined}
                    className="text-[0.9375rem] text-white/80 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="t-label text-white/45">{t.footer.servicesHeading}</h2>
            <ul className="mt-6 space-y-3.5">
              {services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/${locale}/xizmatlar/${service.slug}`}
                    className="text-[0.9375rem] text-white/80 transition-colors hover:text-white"
                  >
                    {service.short}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="t-label text-white/45">{t.footer.contactHeading}</h2>
            {/* Each row renders only if the admin filled it in. An empty
                `<li>` with a dead `tel:` link is worse than a shorter list.

                Only the primary number carries `data-contact-phone`: that
                marker means "the number the site asks people to call", and it
                is what the sync test checks is the same everywhere. The
                secondary line is a second number on purpose. */}
            <ul className="mt-6 space-y-3.5 text-[0.9375rem]">
              {[contact.phone, contact.phoneSecondary].map(
                (number, index) =>
                  number && (
                    <li key={number.href}>
                      <a
                        href={number.href}
                        data-contact-phone={index === 0 ? "" : undefined}
                        className="text-white/80 transition-colors hover:text-white"
                      >
                        {number.display}
                      </a>
                    </li>
                  ),
              )}
              {contact.email && (
                <li>
                  <a
                    href={contact.email.href}
                    className="text-white/80 transition-colors hover:text-white"
                  >
                    {contact.email.display}
                  </a>
                </li>
              )}
            </ul>

            {contact.hours && (
              <>
                <h2 className="t-label mt-8 text-white/45">{t.footer.hoursLabel}</h2>
                <p className="mt-3 text-[0.9375rem] text-white/80">{contact.hours}</p>
              </>
            )}
          </div>

          <div>
            {contact.social.length > 0 && (
              <>
                <h2 className="t-label text-white/45">{t.footer.socialHeading}</h2>
                <ul className="mt-6 space-y-3.5 text-[0.9375rem]">
                  {contact.social.map((item) => (
                    <li key={item.label}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-white/80 transition-colors hover:text-white"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {contact.address && (
              <>
                <h2 className="t-label mt-8 text-white/45">{t.footer.addressLabel}</h2>
                <address className="mt-3 whitespace-pre-line text-[0.9375rem] not-italic leading-relaxed text-white/80">
                  {contact.address}
                </address>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-rule-invert py-8 sm:flex-row sm:items-center sm:justify-between">
          {/* The admin can write the whole line; otherwise it is composed from
              the company name, which is also admin-managed. */}
          <p className="t-label text-white/45">
            {copyright || `© ${year} ${contact.companyName}. ${t.footer.rights}`}
          </p>
          <Link
            href={`/${locale === "uz" ? "ru" : "uz"}`}
            className="t-label text-white/45 transition-colors hover:text-white"
          >
            {locale === "uz" ? "Русский" : "O'zbekcha"}
          </Link>
        </div>
      </div>
    </footer>
  );
}

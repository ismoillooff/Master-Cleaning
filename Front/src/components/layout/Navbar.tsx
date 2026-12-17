"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { gsap, ScrollTrigger, useGSAP, registerGsap, MOTION } from "@/lib/motion";
import { lockScroll } from "@/lib/scroll-lock";
import { navAnchor, navHref } from "@/lib/nav";
import { cx } from "@/lib/cx";
import { LogoMark } from "@/components/brand/LogoMark";
import type { ContactView, NavItemView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Floating navbar.
 *
 * Scroll state is written straight to the DOM rather than through React
 * state: a `setState` on every scroll frame would re-render the whole header
 * 60 times a second for what is a two-class change.
 *
 * ── NAVIGATION COMES FROM DJANGO, WITH A LIFELINE ────────────────────────
 * `links` is the published menu. If it is empty — nobody has built the menu
 * yet, or the API is down — the dictionary's built-in links are used instead.
 * That is the one place in this migration where a frontend fallback is
 * correct: a site whose header has no links at all cannot be navigated, and
 * an empty menu is far more likely to be a mistake than an intention.
 */
export function Navbar({
  t,
  locale,
  links,
  contact,
}: {
  t: Dictionary;
  locale: Locale;
  links: NavItemView[];
  contact: ContactView;
}) {
  const root = useRef<HTMLElement>(null);
  const navLinks: NavItemView[] =
    links.length > 0
      ? links
      : t.nav.links.map((link) => ({ ...link, newTab: false, children: [] }));
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  /**
   * Two kinds of entry now share this bar: one points at a page, the rest at
   * homepage sections. They cannot share one notion of "active" — a route is
   * active because of the URL, a section because of the scroll position — so
   * each is resolved by what actually determines it.
   */
  const isActive = (href: string) => {
    const anchor = navAnchor(href);
    if (!anchor) return pathname === navHref(locale, href);
    return activeId === anchor;
  };

  useGSAP(
    () => {
      registerGsap();
      const bar = root.current?.querySelector<HTMLElement>("[data-nav-bar]");
      if (!bar || !root.current) return;

      let solid = false;
      let hidden = false;

      const setSolid = (next: boolean) => {
        if (next === solid) return;
        solid = next;
        bar.classList.toggle("is-solid", next);
      };

      const setHidden = (next: boolean) => {
        if (next === hidden) return;
        hidden = next;
        gsap.to(root.current, {
          yPercent: next ? -140 : 0,
          duration: 0.45,
          ease: MOTION.ease.expo,
          overwrite: true,
        });
      };

      const trigger = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const y = self.scroll();
          setSolid(y > 24);
          // Never retract while the hero is mid-transformation: the bar is
          // part of that composition and changes colour across it, and a
          // header that vanishes halfway through reads as a glitch.
          const heroPinned = document.documentElement.hasAttribute(
            "data-hero-pinned",
          );
          setHidden(self.direction === 1 && y > 520 && !heroPinned);
        },
      });

      return () => trigger.kill();
    },
    { scope: root },
  );

  // Reveal the bar again whenever the mobile menu opens.
  useEffect(() => {
    lockScroll(menuOpen);
    if (menuOpen && root.current) {
      gsap.to(root.current, { yPercent: 0, duration: 0.3, overwrite: true });
    }
    return () => lockScroll(false);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Active-section highlight. Route entries carry no anchor and are skipped —
  // on the services page there is simply nothing here to observe, and the
  // pathname comparison above covers it.
  useEffect(() => {
    const ids = navLinks
      .map((l) => navAnchor(l.href))
      .filter((id): id is string => Boolean(id));
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: [0, 0.25, 0.6] },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [navLinks]);

  const otherLocale: Locale = locale === "uz" ? "ru" : "uz";

  return (
    <>
      <header
        ref={root}
        className="fixed inset-x-0 top-0 z-50 will-change-transform"
      >
        {/* Readability over the open hero frame. A gradient, not a panel. */}
        <div
          data-nav-scrim
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[132px] bg-[linear-gradient(to_bottom,rgba(0,0,0,0.38),rgba(0,0,0,0))]"
        />

        <div className="shell relative pt-4 md:pt-5">
          <div
            data-nav-bar
            className={cx(
              "flex h-[58px] items-center justify-between gap-6 rounded-2xl pl-4 pr-2 md:pl-5 md:pr-2.5",
              "border border-transparent transition-[background-color,border-color,box-shadow,backdrop-filter]",
              "duration-300 [transition-timing-function:var(--ease-expo)]",
              "[&.is-solid]:border-rule [&.is-solid]:bg-white/82",
              "[&.is-solid]:shadow-[0_1px_2px_rgba(8,17,31,0.04),0_10px_30px_-18px_rgba(8,17,31,0.30)]",
              "[&.is-solid]:backdrop-blur-xl [&.is-solid]:backdrop-saturate-150",
            )}
          >
            <Link
              href={`/${locale}`}
              className="rounded-md py-2"
              aria-label={contact.companyName}
            >
              <LogoMark />
            </Link>

            <nav
              aria-label={contact.companyName}
              className="hidden items-center gap-1 lg:flex"
            >
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={navHref(locale, link.href)}
                    target={link.newTab ? "_blank" : undefined}
                    rel={link.newTab ? "noreferrer noopener" : undefined}
                    data-nav-link
                    aria-current={active ? "true" : undefined}
                    className={cx(
                      "relative rounded-lg px-3.5 py-2 text-[0.9375rem] tracking-[-0.01em]",
                      "transition-colors duration-200",
                      active ? "text-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={cx(
                        "absolute inset-x-3.5 -bottom-0.5 h-px origin-left bg-blue",
                        "transition-transform duration-300 [transition-timing-function:var(--ease-expo)]",
                        active ? "scale-x-100" : "scale-x-0",
                      )}
                    />
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5">
              <LocaleSwitch
                current={locale}
                other={otherLocale}
                label={t.common.switchLocale}
              />

              <a
                href="#kontakt"
                data-nav-cta
                className={cx(
                  "hidden h-[42px] items-center rounded-xl bg-ink px-5 text-[0.9375rem]",
                  "font-medium tracking-[-0.01em] text-white transition-colors duration-200",
                  "hover:bg-blue sm:inline-flex",
                )}
              >
                {t.nav.cta}
              </a>

              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? t.nav.menuClose : t.nav.menuOpen}
                data-nav-outline
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-rule-strong lg:hidden"
              >
                <span className="relative block h-[10px] w-[18px]">
                  <span
                    data-nav-tint
                    className={cx(
                      "absolute left-0 block h-[1.5px] w-full bg-current text-ink transition-transform duration-300",
                      "[transition-timing-function:var(--ease-expo)]",
                      menuOpen ? "top-[4px] rotate-45" : "top-0",
                    )}
                  />
                  <span
                    data-nav-tint
                    className={cx(
                      "absolute left-0 block h-[1.5px] w-full bg-current text-ink transition-transform duration-300",
                      "[transition-timing-function:var(--ease-expo)]",
                      menuOpen ? "top-[4px] -rotate-45" : "top-[8px]",
                    )}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        t={t}
        locale={locale}
        links={navLinks}
        contact={contact}
      />
    </>
  );
}

function LocaleSwitch({
  current,
  other,
  label,
}: {
  current: Locale;
  other: Locale;
  label: string;
}) {
  return (
    <Link
      href={`/${other}`}
      aria-label={label}
      data-nav-outline
      className={cx(
        "t-label flex h-[42px] items-center gap-1 rounded-xl border border-rule-strong px-3",
        "text-muted transition-colors duration-200 hover:border-ink hover:text-ink",
      )}
    >
      <span data-nav-tint className="text-ink">
        {current.toUpperCase()}
      </span>
      <span aria-hidden="true" className="opacity-35">
        /
      </span>
      <span>{other.toUpperCase()}</span>
    </Link>
  );
}

function MobileMenu({
  open,
  onClose,
  t,
  locale,
  links,
  contact,
}: {
  open: boolean;
  onClose: () => void;
  t: Dictionary;
  locale: Locale;
  links: NavItemView[];
  contact: ContactView;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const el = panel.current;
      if (!el) return;

      const items = gsap.utils.toArray<HTMLElement>("[data-menu-item]", el);

      if (open) {
        gsap.set(el, { pointerEvents: "auto" });
        gsap
          .timeline()
          .to(el, { opacity: 1, duration: 0.28, ease: MOTION.ease.out })
          .fromTo(
            items,
            { y: 18, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.45,
              ease: MOTION.ease.expo,
              stagger: 0.045,
            },
            0.06,
          );
      } else {
        gsap.to(el, {
          opacity: 0,
          duration: 0.22,
          ease: MOTION.ease.in,
          onComplete: () => gsap.set(el, { pointerEvents: "none" }),
        });
      }
    },
    { dependencies: [open], scope: panel },
  );

  return (
    <div
      id="mobile-menu"
      ref={panel}
      hidden={!open}
      className={cx(
        "fixed inset-0 z-40 flex flex-col justify-between bg-ink px-5 pb-8 pt-28 opacity-0",
        "pointer-events-none lg:hidden",
      )}
    >
      <nav aria-label={contact.companyName} className="flex flex-col">
        {links.map((link, i) => (
          <Link
            key={link.href}
            href={navHref(locale, link.href)}
            target={link.newTab ? "_blank" : undefined}
            rel={link.newTab ? "noreferrer noopener" : undefined}
            onClick={onClose}
            data-menu-item
            className="flex items-baseline gap-4 border-b border-rule-invert py-5 text-[1.75rem] font-medium tracking-[-0.03em] text-white"
          >
            <span className="t-label w-6 shrink-0 text-white/35 tnum">
              {String(i + 1).padStart(2, "0")}
            </span>
            {link.label}
          </Link>
        ))}
      </nav>

      <div data-menu-item className="space-y-4">
        {contact.phone && (
          <a
            href={contact.phone.href}
            data-contact-phone
            className="block text-[1.375rem] font-medium tracking-[-0.02em] text-white"
          >
            {contact.phone.display}
          </a>
        )}
        <div className="flex gap-2.5">
          <a
            href="#kontakt"
            onClick={onClose}
            className="inline-flex h-[52px] flex-1 items-center justify-center rounded-xl bg-blue px-5 font-medium text-white"
          >
            {t.nav.cta}
          </a>
          <Link
            href={`/${locale === "uz" ? "ru" : "uz"}`}
            className="t-label inline-flex h-[52px] items-center justify-center rounded-xl border border-rule-invert-strong px-5 text-white"
          >
            {locale === "uz" ? "RU" : "UZ"}
          </Link>
        </div>
      </div>
    </div>
  );
}

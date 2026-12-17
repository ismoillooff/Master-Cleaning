"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { LeadForm } from "@/components/ui/LeadForm";
import { Magnetic } from "@/components/ui/Magnetic";
import { BrandCircle } from "@/components/brand/BrandCircle";
import type { ContactView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Services page conversion — MEDIUM-HIGH motion.
 *
 * ── RELATED TO THE HOMEPAGE CTA, NOT THE SAME ────────────────────────────
 * The homepage closes by unfolding a blue field from inside the content width
 * to full bleed — the brand colour that opened the page closing it. Repeating
 * that here would spend the site's one resolving gesture twice.
 *
 * So the family resemblance is kept and the motion inverted: this field is
 * already full-bleed and RISES, its top edge climbing from below the fold with
 * its corner radius relaxing to zero as it settles. The homepage's blue opens
 * outward; this one comes up to meet the reader. Same colour, same clip-path
 * technique, opposite direction — which is what makes the two read as one
 * system rather than one asset used twice.
 *
 * The form itself is the shared `LeadForm`, so there is exactly one validation
 * rule, one payload and one thing to fix on this site.
 */
export function ServicesCta({
  t,
  locale,
  contact,
}: {
  t: Dictionary;
  locale: Locale;
  contact: ContactView;
}) {
  const root = useRef<HTMLElement>(null);
  const copy = t.servicesPage.cta;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        // One clip-path on one element. The copy above it never reflows,
        // because nothing about the field's layout box changes.
        const rise = gsap.fromTo(
          "[data-cta-field]",
          { clipPath: "inset(34% 0% 0% 0% round 32px 32px 0 0)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "top 34%",
              scrub: 0.6,
            },
          },
        );

        const rows = gsap.utils.toArray<HTMLElement>("[data-field]", root.current!);
        gsap.set(rows, { opacity: 0, y: 16 });
        const stagger = gsap.to(rows, {
          opacity: 1,
          y: 0,
          duration: MOTION.dur.section,
          ease: MOTION.ease.expo,
          stagger: MOTION.stagger.cards,
          scrollTrigger: {
            trigger: root.current,
            start: "top 45%",
            toggleActions: "play none none none",
          },
        });

        return () => {
          rise.scrollTrigger?.kill();
          rise.kill();
          stagger.scrollTrigger?.kill();
          stagger.kill();
          gsap.set("[data-cta-field]", { clearProps: "clipPath" });
          gsap.set(rows, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      id="kontakt"
      ref={root}
      className="relative isolate py-24 text-white md:py-32 lg:py-40"
      aria-labelledby="services-cta-heading"
    >
      <div
        data-cta-field
        aria-hidden="true"
        className="absolute inset-0 -z-10 overflow-hidden bg-blue"
      >
        {/* The brand sphere, cropped by the field — the same object the hero
            and the footer carry, never a complete floating ball. */}
        <BrandCircle
          variant="solid"
          className="absolute -left-[14%] -top-[48%] w-[64vw] max-w-[700px] bg-white/8"
        />
      </div>

      <div className="shell">
        <div className="grid-12 gap-y-16">
          <div className="col-span-12 lg:col-span-6">
            <div className="relative border-t border-white/30 pt-4">
              <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-white" />
              <p className="t-label text-white/65">{t.contact.label}</p>
            </div>

            <h2 data-field id="services-cta-heading" className="t-h2 mt-8 text-white md:mt-12">
              {copy.heading.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>

            <p data-field className="t-lead mt-7 max-w-md text-white/75">
              {copy.lead}
            </p>

            {contact.phone && (
              <div className="mt-10 border-t border-white/25 pt-6">
                <p className="t-label text-white/60">{t.contact.orCall}</p>
                <Magnetic className="mt-3 inline-block">
                  <a
                    href={contact.phone.href}
                    data-contact-phone
                    className="inline-block text-[clamp(1.5rem,3vw,2.25rem)] font-medium leading-none tracking-[-0.035em] text-white transition-opacity duration-200 hover:opacity-80"
                  >
                    {contact.phone.display}
                  </a>
                </Magnetic>
              </div>
            )}
          </div>

          <div className="col-span-12 lg:col-span-5 lg:col-start-8">
            <h3 className="t-h3 text-white">{t.contact.heading}</h3>
            <p className="t-body mt-4 max-w-sm text-white/70">{t.contact.lead}</p>
            <LeadForm
              t={t}
              locale={locale}
              tone="onBlue"
              className="mt-10"
              phone={contact.phone}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { Magnetic } from "@/components/ui/Magnetic";
import { LeadForm } from "@/components/ui/LeadForm";
import { BrandCircle } from "@/components/brand/BrandCircle";
import type { ContactView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Conversion section.
 *
 * The blue field opens from inside the content width to edge-to-edge as the
 * reader arrives — the same brand blue that opened the page now closes it, so
 * the site resolves rather than just stopping. Driven by `clip-path`, so the
 * growth is compositor work and the copy above it never reflows.
 *
 * Fields sit directly on the blue as underlined rows. The page has spent
 * eleven sections avoiding boxes; introducing a white card at the most
 * important moment would undo that.
 */
export function FinalCta({
  t,
  locale,
  contact,
}: {
  t: Dictionary;
  locale: Locale;
  contact: ContactView;
}) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        // Two stages, mirroring the hero in reverse: the hero's photograph
        // opened outward, and the page now closes on the same brand blue doing
        // the same thing. Horizontal first, then vertical — one motion reads
        // as a fade-in, two read as a field being unfolded.
        const field = gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top bottom",
            end: "top 30%",
            scrub: 0.6,
          },
        });

        field
          .fromTo(
            "[data-cta-field]",
            { clipPath: "inset(16% 26% 16% 26% round 28px)" },
            {
              clipPath: "inset(16% 0% 16% 0% round 14px)",
              ease: "none",
              duration: 0.55,
            },
            0,
          )
          .to(
            "[data-cta-field]",
            {
              clipPath: "inset(0% 0% 0% 0% round 0px)",
              ease: "none",
              duration: 0.45,
            },
            0.55,
          );

        // Content only after the field has finished opening — a headline
        // arriving mid-expansion would be cropped by its own background.
        const rows = gsap.utils.toArray<HTMLElement>("[data-field]", root.current!);
        gsap.set(rows, { opacity: 0, y: 16 });
        const stagger = gsap.to(rows, {
          opacity: 1,
          y: 0,
          duration: MOTION.dur.section,
          ease: MOTION.ease.expo,
          stagger: MOTION.stagger.cards,
          scrollTrigger: { trigger: root.current, start: "top 40%", toggleActions: "play none none none" },
        });

        return () => {
          field.scrollTrigger?.kill();
          field.kill();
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
      aria-labelledby="cta-heading"
    >
      <div
        data-cta-field
        aria-hidden="true"
        className="absolute inset-0 -z-10 overflow-hidden bg-blue"
      >
        {/* The hero circle, returning — flat, cropped by the field */}
        <BrandCircle
          variant="solid"
          className="absolute -bottom-[55%] -right-[12%] w-[70vw] max-w-[760px] bg-white/8"
        />
      </div>

      <div className="shell">
        <div className="grid-12 gap-y-16">
          <div className="col-span-12 lg:col-span-6">
            <div className="relative border-t border-white/30 pt-4">
              <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-white" />
              <p className="t-label text-white/65">{t.contact.label}</p>
            </div>

            {/* Part of the same delayed stagger as the form: nothing here may
                appear until the blue field has finished expanding. */}
            <h2 data-field className="t-h2 mt-8 text-white md:mt-12">
              {t.finalCta.heading.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>

            <p data-field className="t-lead mt-7 max-w-md text-white/75">
              {t.finalCta.subtitle}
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
            <h3 id="cta-heading" className="t-h3 text-white">
              {t.contact.heading}
            </h3>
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
"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { LeadForm } from "@/components/ui/LeadForm";
import { Magnetic } from "@/components/ui/Magnetic";
import { BrandCircle } from "@/components/brand/BrandCircle";
import type { ContactView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Conversion — HIGH motion, and the third member of one family.
 *
 * The homepage's blue field unfolds outward from the content width to full
 * bleed. The services page inverts that: its field is already full bleed and
 * RISES to meet the reader. Both are vertical.
 *
 * So this one is horizontal. The field wipes in from the left edge, which is
 * the axis neither of the others uses and the same direction the reader's eye
 * travels through the sentence above it. Same colour, same clip-path
 * technique, same brand sphere cropped by the field — a third gesture in one
 * grammar rather than a third asset.
 *
 * ── ONE FORM, EVERYWHERE ─────────────────────────────────────────────────
 * The shared `LeadForm`. There is one validation rule, one payload and one
 * thing to fix on this site; an about-page form would be a second of each.
 * It is told where it lives so the enquiry arrives labelled — see the
 * `source` prop.
 *
 * ── LAYOUT ───────────────────────────────────────────────────────────────
 * The services CTA sets its heading and its form side by side. Here the
 * heading takes a full row of its own and the phone number and the form share
 * the row beneath it, so the page closes on a statement rather than on a
 * column of type competing with a set of inputs.
 */
export function AboutCta({
  t,
  locale,
  contact,
}: {
  t: Dictionary;
  locale: Locale;
  contact: ContactView;
}) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.cta;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        // One clip-path on one element. Nothing about the field's layout box
        // changes, so the copy inside it never reflows as it arrives.
        const wipe = gsap.fromTo(
          "[data-about-cta-field]",
          { clipPath: "inset(0% 100% 0% 0% round 0 32px 32px 0)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "top 40%",
              scrub: 0.6,
            },
          },
        );

        const rows = gsap.utils.toArray<HTMLElement>("[data-cta-row]", root.current!);
        gsap.set(rows, { opacity: 0, y: 18 });
        const stagger = gsap.to(rows, {
          opacity: 1,
          y: 0,
          duration: MOTION.dur.section,
          ease: MOTION.ease.expo,
          stagger: MOTION.stagger.cards,
          scrollTrigger: {
            trigger: root.current,
            start: "top 50%",
            toggleActions: "play none none none",
          },
        });

        return () => {
          wipe.scrollTrigger?.kill();
          wipe.kill();
          stagger.scrollTrigger?.kill();
          stagger.kill();
          gsap.set("[data-about-cta-field]", { clearProps: "clipPath" });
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
      aria-labelledby="about-cta-heading"
    >
      <div
        data-about-cta-field
        aria-hidden="true"
        className="absolute inset-0 -z-10 overflow-hidden bg-blue"
      >
        {/* The brand sphere, cropped by the field — the same object the hero
            and the footer carry, never a complete floating ball. */}
        <BrandCircle
          variant="solid"
          className="absolute -bottom-[46%] -right-[10%] w-[58vw] max-w-[680px] bg-white/8"
        />
      </div>

      <div className="shell">
        <div className="relative border-t border-white/30 pt-4">
          <span aria-hidden="true" className="absolute -top-px left-0 h-[3px] w-10 bg-white" />
          <p className="t-label text-white/65">{t.contact.label}</p>
        </div>

        <h2 data-cta-row id="about-cta-heading" className="t-h2 mt-8 max-w-[20ch] text-white md:mt-12">
          {copy.heading.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h2>

        <p data-cta-row className="t-lead mt-7 max-w-xl text-white/75">
          {copy.lead}
        </p>

        <div className="mt-14 grid-12 gap-y-14 md:mt-20">
          <div data-cta-row className="col-span-12 lg:col-span-5">
            <div className="border-t border-white/25 pt-6">
              <p className="t-label text-white/60">{t.contact.orCall}</p>
              {/* Django's site settings — never a hard-coded number. */}
              {contact.phone && (
                <Magnetic className="mt-3 inline-block">
                  <a
                    href={contact.phone.href}
                    data-contact-phone
                    className="inline-block text-[clamp(1.5rem,3vw,2.25rem)] font-medium leading-none tracking-[-0.035em] text-white transition-opacity duration-200 hover:opacity-80"
                  >
                    {contact.phone.display}
                  </a>
                </Magnetic>
              )}
              <p className="mt-4 max-w-xs text-[0.9375rem] leading-[1.5] text-white/65">
                {t.contact.lead}
              </p>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-6 lg:col-start-7">
            <h3 className="t-h3 text-white">{t.contact.heading}</h3>
            <LeadForm
              t={t}
              locale={locale}
              tone="onBlue"
              source="/biz-haqimizda#kontakt"
              className="mt-8"
              phone={contact.phone}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

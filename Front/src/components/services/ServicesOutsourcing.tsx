"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { ButtonLink } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { serviceByKey } from "@/content/services";
import { ServiceHead } from "./ServiceParts";
import type { Dictionary, Locale } from "@/content";

const META = serviceByKey("outsourcing");

/**
 * 07 Outsourcing — HIGH motion, dark field. The page's third and last peak.
 *
 * Outsourcing is not a cleaning job, it is a staffing contract, so it is the
 * one service that leaves the white page entirely. The ink field also does
 * structural work: it separates the six "what we clean" sections above from
 * the "how we operate" sections below, which is a real change of subject that
 * a hairline could not carry.
 *
 * ── ROWS THAT DISAGREE ───────────────────────────────────────────────────
 * The operation rows arrive alternately from the left and the right and lock
 * into one column — the site's SEPARATE → ALIGN move, stated on a dark surface
 * for the only time on the page. Displacement is 70px, not the 110px used in
 * the daylight sections: white-on-ink type at speed smears, and the same
 * distance reads as further against a dark ground.
 *
 * The big figure sits BEHIND the content at low opacity rather than beside it.
 * A 200+ set at display size next to the copy competes with the heading for
 * the same glance; behind it, it is texture that resolves into a number.
 */
export function ServicesOutsourcing({ t, locale }: { t: Dictionary; locale: Locale }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.outsourcing;
  const copy = t.servicesPage.outsourcing;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      const build = (distance: number) => {
        const rows = gsap.utils.toArray<HTMLElement>("[data-op-row]", root.current!);
        if (!rows.length) return;

        rows.forEach((row, i) => {
          gsap.set(row, { x: i % 2 === 0 ? -distance : distance, opacity: 0 });
        });

        const tween = gsap.to(rows, {
          x: 0,
          opacity: 1,
          duration: MOTION.dur.cinematic,
          ease: MOTION.ease.expo,
          stagger: MOTION.stagger.cards,
          scrollTrigger: {
            trigger: "[data-op-list]",
            start: "top 82%",
            toggleActions: "play none none none",
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(rows, { clearProps: "all" });
        };
      };

      mm.add(MQ.desktop, () => build(70));
      // Vertical only below `lg`: 70px of horizontal travel on a 390px screen
      // widens the document and reads as a stutter, not a move.
      mm.add(MQ.belowDesktop, () => build(0));

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="relative isolate overflow-hidden bg-ink section-y text-white"
      lang={locale}
    >
      {/* Texture, not a headline. Cropped by the section on three sides so it
          never reads as a floating decorative number. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[8%] -right-[3%] -z-10 select-none text-[clamp(11rem,32vw,26rem)] font-medium leading-[0.72] tracking-[-0.06em] text-white/[0.045]"
      >
        200+
      </span>

      <div className="shell">
        <div className="lg:flex lg:items-start lg:justify-between lg:gap-20">
          <ServiceHead
            meta={META}
            short={s.short}
            title={copy.heading.join(" ")}
            summary={s.summary}
            description={s.description}
            tone="dark"
            className="lg:max-w-[52%]"
          />

          <div className="mt-12 lg:mt-0 lg:w-[38%] lg:shrink-0 lg:pt-16">
            <Reveal variant="clip">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px]">
                <Figure
                  slot={META.image}
                  alt={t.alt[META.image.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 38vw"
                  className="h-full w-full"
                />
              </div>
            </Reveal>

            <div className="mt-9 border-t border-rule-invert pt-5">
              <p className="t-label text-white/45">{copy.staffHeading}</p>
              <Reveal variant="up" stagger={0.05} className="mt-4">
                <ul className="flex flex-wrap gap-x-2.5 gap-y-2">
                  {copy.staff.map((role) => (
                    <li
                      key={role}
                      data-stagger
                      className="rounded-full border border-rule-invert px-3.5 py-2 text-[0.875rem] text-white/75"
                    >
                      {role}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </div>

        <div data-op-list className="mt-16 md:mt-24">
          <p className="t-label border-t border-rule-invert pt-5 text-white/45">
            {copy.operationHeading}
          </p>

          <ul className="mt-2">
            {copy.operation.map((item, i) => (
              <li
                key={item.title}
                data-op-row
                className="grid grid-cols-1 gap-y-2 border-b border-rule-invert py-7 md:grid-cols-12 md:gap-x-8 md:py-9"
              >
                <span className="t-label tnum text-white/40 md:col-span-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="t-h4 text-white md:col-span-4">{item.title}</h3>
                <p className="t-body max-w-2xl text-white/60 md:col-span-7">{item.desc}</p>
              </li>
            ))}
          </ul>
        </div>

        <Reveal variant="up" className="mt-12">
          <Magnetic className="inline-block">
            <ButtonLink href="#kontakt" tone="onDark">
              {copy.cta}
            </ButtonLink>
          </Magnetic>
        </Reveal>
      </div>
    </section>
  );
}

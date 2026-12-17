"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { ButtonLink } from "@/components/ui/Button";
import { Magnetic } from "@/components/ui/Magnetic";
import { IMAGES } from "@/content/images";
import { useReveal } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Large-object capability — MEDIUM-HIGH motion, and the page's first peak.
 *
 * One photograph, wider than the text column and short of the viewport edge,
 * that settles from 1.04 to 1 as the reader arrives. The settle is scrubbed
 * against the section rather than played once, so the picture is still
 * arriving while the claim beside it is being read — which is the whole
 * argument of the section: this is a scale of work, not a service tier.
 *
 * It stops short of full bleed on purpose. The homepage owns the move where a
 * frame takes the entire viewport; a second full-screen frame two pages later
 * would be the same gesture spent twice, and the page still has an outsourcing
 * field and a CTA that need somewhere louder to go.
 */
export function AboutCapability({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.capability;

  useReveal(root, { start: "top 74%", stagger: 0.05, y: 20 });

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        // Two transforms on two nested elements: the frame settles, the
        // picture inside it drifts the other way. Both compositor-only.
        const settle = gsap.fromTo(
          "[data-cap-frame]",
          { scale: 1.04 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top 88%",
              end: "top 30%",
              scrub: 0.7,
            },
          },
        );

        const drift = gsap.fromTo(
          "[data-cap-drift]",
          { yPercent: -4 },
          {
            yPercent: 4,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.7,
            },
          },
        );

        return () => {
          [settle, drift].forEach((tw) => {
            tw.scrollTrigger?.kill();
            tw.kill();
          });
          gsap.set("[data-cap-frame], [data-cap-drift]", { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          lead={copy.lead}
          align="between"
        />
      </div>

      <Reveal variant="clip" className="mt-14 md:mt-20" late>
        <div
          data-cap-frame
          className="relative mx-auto aspect-[4/3] w-full overflow-hidden sm:aspect-[16/9] lg:aspect-[21/9] lg:w-[88vw] lg:max-w-[1680px] lg:rounded-[28px]"
        >
          <div data-cap-drift className="absolute -inset-y-[6%] inset-x-0">
            <Figure
              slot={IMAGES.project1}
              alt={t.alt[IMAGES.project1.id]}
              pendingLabel={t.media.pending}
              sizes="(max-width: 1024px) 100vw, 88vw"
              className="h-full w-full"
            />
          </div>
        </div>
      </Reveal>

      <div className="shell">
        <div className="mt-12 md:mt-16 lg:flex lg:items-start lg:justify-between lg:gap-16">
          <ul className="grid grid-cols-1 gap-x-12 border-t border-rule sm:grid-cols-2 lg:max-w-[62%] lg:flex-1">
            {copy.points.map((point) => (
              <li
                key={point}
                data-reveal-el
                className="flex items-start gap-3 border-b border-rule py-4 text-[1rem] leading-[1.45] text-ink md:py-5 md:text-[1.0625rem]"
              >
                <span
                  aria-hidden="true"
                  className="mt-[0.55em] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-blue"
                />
                {point}
              </li>
            ))}
          </ul>

          <div data-reveal-el className="mt-10 shrink-0 lg:mt-0 lg:pt-4">
            <Magnetic className="inline-block">
              <ButtonLink href="#kontakt" tone="primary">
                {copy.cta}
              </ButtonLink>
            </Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}

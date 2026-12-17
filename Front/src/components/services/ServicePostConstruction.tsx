"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { serviceByKey } from "@/content/services";
import { ServiceHead, InclusionList, ObjectTypeLine, ServiceCta } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("postConstruction");

/**
 * 02 Post-renovation — MEDIUM-HIGH motion. Split composition.
 *
 * This service is the only one on the page whose subject is a CHANGE of state,
 * so the section is built as one frame holding both states with a divider
 * between them. The divider starts well right of centre — the unfinished side
 * dominating, which is what the object actually looks like when Clean Master
 * arrives — and travels left as the reader descends until the finished side
 * has the frame.
 *
 * It is not a drag toy. There is no handle and nothing to operate: the reader
 * is not being asked to play with the object, they are being shown the work
 * happening in the direction they are already moving. The draggable comparison
 * lives once on this page, in the proof section, where a reader who wants to
 * inspect can.
 *
 * Two clip-paths per frame, both compositor work. Nothing reflows.
 */
export function ServicePostConstruction({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.postConstruction;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        // One proxy number drives both layers, so the two edges can never
        // disagree about where the seam is.
        const split = { at: 66 };
        const before = root.current!.querySelector<HTMLElement>("[data-split-before]");
        const after = root.current!.querySelector<HTMLElement>("[data-split-after]");
        const seam = root.current!.querySelector<HTMLElement>("[data-split-seam]");
        if (!before || !after) return;

        const apply = () => {
          before.style.clipPath = `inset(0 ${100 - split.at}% 0 0)`;
          after.style.clipPath = `inset(0 0 0 ${split.at}%)`;
          if (seam) seam.style.left = `${split.at}%`;
        };
        apply();

        const tween = gsap.to(split, {
          at: 12,
          ease: "none",
          onUpdate: apply,
          scrollTrigger: {
            trigger: root.current,
            start: "top 72%",
            end: "bottom 78%",
            scrub: 0.6,
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          before.style.clipPath = "";
          after.style.clipPath = "";
          if (seam) seam.style.left = "";
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="section-y bg-mist [overflow-x:clip]"
    >
      <div className="shell">
        <div className="lg:flex lg:items-start lg:justify-between lg:gap-20">
          <ServiceHead
            meta={META}
            short={s.short}
            title={s.title}
            summary={s.summary}
            description={s.description}
            className="lg:max-w-[46%]"
          />

          <Reveal variant="up" stagger={0.05} className="mt-12 lg:mt-0 lg:w-[44%] lg:pt-16">
            <InclusionList items={s.inclusions} />
          </Reveal>
        </div>

        <Reveal variant="clip" className="mt-14 md:mt-20" late>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] sm:aspect-[2/1]">
            {/* Both layers fill the frame; only their clips differ, so the
                seam is a single edge rather than two boxes meeting. */}
            <div data-split-after className="absolute inset-0">
              <Figure
                slot={IMAGES.baPostConstructionAfter}
                alt={t.alt[IMAGES.baPostConstructionAfter.id]}
                pendingLabel={t.media.pending}
                sizes="100vw"
                className="h-full w-full"
              />
            </div>
            <div data-split-before className="absolute inset-0">
              <Figure
                slot={IMAGES.baPostConstructionBefore}
                alt={t.alt[IMAGES.baPostConstructionBefore.id]}
                pendingLabel={t.media.pending}
                sizes="100vw"
                className="h-full w-full"
              />
            </div>

            <span
              data-split-seam
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[66%] w-px bg-white/80"
            />

            <span className="t-label absolute left-4 top-4 bg-ink/75 px-2.5 py-1.5 text-white backdrop-blur-sm md:left-6 md:top-6">
              {s.beforeLabel}
            </span>
            <span className="t-label absolute right-4 top-4 bg-white/85 px-2.5 py-1.5 text-ink backdrop-blur-sm md:right-6 md:top-6">
              {s.afterLabel}
            </span>
          </div>
        </Reveal>

        <div className="mt-10 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <ObjectTypeLine
            label={t.contact.fields.objectType}
            items={s.objectTypes}
            className="sm:max-w-md sm:flex-1"
          />
          <ServiceCta label={t.servicesPage.ctaLabel} className="shrink-0" />
        </div>
      </div>
    </section>
  );
}

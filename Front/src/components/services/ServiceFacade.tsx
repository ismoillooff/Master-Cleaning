"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { serviceByKey } from "@/content/services";
import { ServiceHead, InclusionList, ObjectTypeLine, ServiceCta } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("facade");

/**
 * 03 Facade and high-rise windows — HIGH motion. The page's second peak, and
 * the only section that holds anything still.
 *
 * ── WHY THIS ONE GETS THE PIN ────────────────────────────────────────────
 * Every other service happens on a plane the reader can see all of at once.
 * This one happens up the side of a building, and a landscape frame flattens
 * exactly the dimension that makes the work difficult. So the copy is held
 * while a portrait photograph travels past it: the reader descends the
 * building while reading what is done to it.
 *
 * It is `position: sticky`, not a ScrollTrigger pin. Sticky cooperates with
 * Lenis, survives a resize without a refresh, needs no spacer element, and
 * degrades to an ordinary stacked block below `lg` with no second code path.
 *
 * ── NO CLAIM THAT IS NOT VERIFIED ────────────────────────────────────────
 * The copy says "certified protection systems for working at height" and
 * stops there. It does not name a rope-access standard or a certifying body,
 * because nobody has confirmed one — and on a page about working eighty
 * metres up, an invented safety credential is the single worst thing that
 * could be written.
 */
export function ServiceFacade({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.facade;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        // The photograph climbs inside its own frame. 14% of travel across the
        // whole sticky range: enough to read as descending the building, far
        // short of the "image sliding around" that a larger figure produces.
        const climb = gsap.fromTo(
          "[data-facade-inner]",
          { yPercent: -7 },
          {
            yPercent: 7,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );

        return () => {
          climb.scrollTrigger?.kill();
          climb.kill();
          gsap.set("[data-facade-inner]", { clearProps: "all" });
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
      className="section-y [overflow-x:clip]"
    >
      <div className="shell">
        <div className="lg:grid lg:grid-cols-12 lg:gap-x-[clamp(24px,3vw,48px)]">
          {/* Held. Everything the reader needs stays put while the building
              goes by; `items-start` on the grid is what lets it stick. */}
          <div className="lg:col-span-5 lg:self-start lg:sticky lg:top-[16vh]">
            <ServiceHead
              meta={META}
              short={s.short}
              title={s.title}
              summary={s.summary}
              description={s.description}
            />

            <Reveal variant="up" stagger={0.055} className="mt-10">
              <InclusionList items={s.inclusions} />
            </Reveal>

            <ObjectTypeLine
              label={t.contact.fields.objectType}
              items={s.objectTypes}
              className="mt-9"
            />

            <ServiceCta label={t.servicesPage.ctaLabel} className="mt-9" />
          </div>

          {/* Travels. Tall on purpose — the whole section exists to give this
              picture the one dimension a services grid would crop away. */}
          <div className="mt-12 lg:col-span-6 lg:col-start-7 lg:mt-0">
            <Reveal variant="clip">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[24px] lg:aspect-[2/3.4]">
                <div data-facade-inner className="absolute -inset-y-[8%] inset-x-0">
                  <Figure
                    slot={META.image}
                    alt={t.alt[META.image.id]}
                    pendingLabel={t.media.pending}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="h-full w-full"
                  />
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

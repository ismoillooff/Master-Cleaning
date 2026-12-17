"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { useImageReveal, useParallax } from "@/lib/motion-hooks";
import { serviceByKey } from "@/content/services";
import { ServiceHead, InclusionList, ObjectTypeLine } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("general");

/**
 * 01 General cleaning — MEDIUM motion. Editorial layout.
 *
 * The most-requested service opens the detail run, so it is told the plainest
 * way the page has: one photograph held on the left while the copy and the
 * inclusion list assemble on the right. Nothing here competes with the facade
 * section further down, which is where the motion peaks.
 *
 * The photograph enters by crop rather than by fade — the site's rule for
 * photography — and drifts inside its frame as the reader passes, so the
 * column of text and the picture beside it never move at the same rate.
 */
export function ServiceGeneral({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.general;

  useImageReveal(root, { start: "top 78%" });
  useParallax(root);

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="section-y [overflow-x:clip]"
    >
      <div className="shell">
        <div className="grid-12 gap-y-12">
          {/* Sticky on desktop only for as long as the list beside it runs —
              the picture stays with the words that describe it. */}
          <div className="col-span-12 lg:col-span-6">
            <div
              data-image-reveal="up"
              className="relative aspect-[4/5] w-full overflow-hidden rounded-[24px] sm:aspect-[3/2] lg:sticky lg:top-[18vh] lg:aspect-[4/5]"
            >
              <div data-image-reveal-inner data-parallax="5" className="absolute -inset-y-[6%] inset-x-0">
                <Figure
                  slot={META.image}
                  alt={t.alt[META.image.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 46vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 lg:col-start-8">
            <ServiceHead
              meta={META}
              short={s.short}
              title={s.title}
              summary={s.summary}
              description={s.description}
            />

            <Reveal variant="up" stagger={0.055} className="mt-10 md:mt-12">
              <InclusionList items={s.inclusions} />
            </Reveal>

            <ObjectTypeLine
              label={t.contact.fields.objectType}
              items={s.objectTypes}
              className="mt-10"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

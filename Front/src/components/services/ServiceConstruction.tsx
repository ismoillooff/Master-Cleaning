"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { useImageReveal } from "@/lib/motion-hooks";
import { serviceByKey } from "@/content/services";
import { ServiceHead, InclusionList, ObjectTypeLine, ServiceCta } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("construction");

/**
 * 06 Handover-ready cleanup — MEDIUM motion. Checklist.
 *
 * Written for one reader: the site manager at a construction company who has
 * to hand a building over on a date. Everything above this section addresses
 * an owner or a facility manager; this one addresses a contractor, and it is
 * the section that makes the page B2B rather than residential.
 *
 * So the layout is the quietest on the page and the only one that reads as a
 * document: a numbered checklist against a single photograph of the finished
 * state. The motion is one crop reveal and a staggered list. It comes directly
 * after the floor triptych, which is busy, and directly before the outsourcing
 * field, which is the loudest thing here — a trough between two peaks.
 */
export function ServiceConstruction({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.construction;

  useImageReveal(root, { start: "top 78%" });

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="section-y [overflow-x:clip]"
    >
      <div className="shell">
        <div className="grid-12 gap-y-12">
          <div className="col-span-12 lg:col-span-6">
            <ServiceHead
              meta={META}
              short={s.short}
              title={s.title}
              summary={s.summary}
              description={s.description}
            />

            <Reveal variant="up" stagger={0.06} className="mt-10 md:mt-12">
              <InclusionList items={s.inclusions} />
            </Reveal>

            <div className="mt-10 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
              <ObjectTypeLine
                label={t.contact.fields.objectType}
                items={s.objectTypes}
                className="sm:flex-1"
              />
              <ServiceCta label={t.servicesPage.ctaLabel} className="shrink-0" />
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 lg:col-start-8">
            <div
              data-image-reveal="right"
              className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] lg:sticky lg:top-[20vh] lg:aspect-[4/5]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={META.image}
                  alt={t.alt[META.image.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { useImageReveal, useLineGrow } from "@/lib/motion-hooks";
import { serviceByKey } from "@/content/services";
import { ServiceHead, ObjectTypeLine } from "./ServiceParts";
import type { Dictionary } from "@/content";

const META = serviceByKey("marble");

/**
 * 04 Granite and marble — MEDIUM motion. Staged treatment.
 *
 * ── WHY NOT A DRAG COMPARISON HERE ───────────────────────────────────────
 * The obvious move for stone is a before/after slider, and this page already
 * has one — in the proof section, with a Marmar tab. Building a second one
 * here would put the same control on the same page twice and teach the reader
 * that the sections are interchangeable, which is the template reading the
 * whole page is arranged to avoid.
 *
 * What marble actually has that no other service does is a SEQUENCE. The
 * finish is not one operation; it is five, each with a finer abrasive than the
 * last, and the shine at the end is a consequence of the order. So the section
 * numbers the stages against one close-up, and the hairline between each stage
 * draws itself as the reader arrives — the page's quietest motion, on its most
 * tactile subject.
 */
export function ServiceMarble({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const s = t.servicesPage.services.marble;

  useImageReveal(root, { start: "top 76%" });
  useLineGrow(root, { start: "top 74%", stagger: 0.06 });

  return (
    <section
      ref={root}
      id={META.anchor}
      data-service={META.key}
      className="section-y [overflow-x:clip]"
    >
      <div className="shell">
        <ServiceHead
          meta={META}
          short={s.short}
          title={s.title}
          summary={s.summary}
          description={s.description}
          className="max-w-3xl"
        />

        <div className="mt-14 grid-12 gap-y-12 md:mt-20">
          {/* Close-up: this is the one section where the surface itself is
              the subject, so the frame is square and tight rather than wide. */}
          <div className="col-span-12 lg:col-span-5">
            <div
              data-image-reveal="left"
              className="relative aspect-square w-full overflow-hidden rounded-[24px]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={META.image}
                  alt={t.alt[META.image.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>

          <ol className="col-span-12 lg:col-span-6 lg:col-start-7">
            {s.inclusions.map((stage, i) => (
              <li key={stage} className="relative pt-5 md:pt-6">
                <span
                  data-line
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 block h-px bg-rule"
                />
                <Reveal variant="up" delay={i * 0.05}>
                  <div className="flex items-baseline gap-5 pb-5 md:gap-7 md:pb-6">
                    <span className="t-label tnum shrink-0 text-blue">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="t-h4 text-ink">{stage}</span>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>

        <ObjectTypeLine
          label={t.contact.fields.objectType}
          items={s.objectTypes}
          className="mt-12 max-w-xl"
        />
      </div>
    </section>
  );
}

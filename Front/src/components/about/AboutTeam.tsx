"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { useScrollAssembly, useImageReveal, useReveal } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * The team — MEDIUM motion.
 *
 * ── NO PROFILE CARDS ─────────────────────────────────────────────────────
 * The obvious about-page move is a row of portraits with names and titles.
 * This page does not have them: no employee names, photographs or roles have
 * been supplied, and inventing a leadership team is the single most damaging
 * thing an about page can do to the trust it exists to build. Stock portraits
 * with invented captions are worse than no faces at all, because a visitor
 * who reverse-searches one has learned something true about the company.
 *
 * So the section shows the work instead of the workers' names: three
 * operational photographs the site already owns — a supervised team, a
 * machine being prepared, a floor being cleaned — assembling into a magazine
 * composition, with what actually happens to a person before they reach an
 * object set beside them as text.
 *
 * ── MOTION ───────────────────────────────────────────────────────────────
 * The supporting frames start displaced to either side and lock around the
 * main photograph; each poster is then wiped in from its own edge. Frame
 * moves, contents reveal — the same two-layer idea the equipment spread uses,
 * so the two read as one system.
 */
export function AboutTeam({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.team;

  useScrollAssembly(root, { start: "top 76%", stagger: 0.1 });
  useImageReveal(root, { start: "top 80%" });
  useReveal(root, { start: "top 70%", stagger: 0.06, y: 20 });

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

        {/* Grid tracks rather than absolute positioning: the spread has to
            reflow at every width, and an absolutely-placed composition only
            ever looks composed at the one width it was built for. */}
        <div className="mt-16 grid grid-cols-12 gap-4 md:mt-24 md:gap-5">
          <div
            data-assemble="up"
            data-assemble-d="60"
            data-assemble-i={0}
            className="col-span-12 lg:col-span-8"
          >
            <div
              data-image-reveal="up"
              className="relative aspect-[16/10] w-full overflow-hidden rounded-[22px] lg:aspect-[16/9]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={IMAGES.svcOutsourcingTeam}
                  alt={t.alt[IMAGES.svcOutsourcingTeam.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>

          <div
            data-assemble="right"
            data-assemble-d="90"
            data-assemble-i={1}
            className="col-span-6 lg:col-span-4"
          >
            <div
              data-image-reveal="right"
              className="relative aspect-[3/4] w-full overflow-hidden rounded-[22px] lg:aspect-[4/5]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={IMAGES.equipmentDetail}
                  alt={t.alt[IMAGES.equipmentDetail.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 50vw, 33vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>

          <div
            data-assemble="left"
            data-assemble-d="90"
            data-assemble-i={2}
            className="col-span-6 lg:col-span-5"
          >
            <div
              data-image-reveal="left"
              className="relative aspect-[3/4] w-full overflow-hidden rounded-[22px] lg:aspect-[16/10]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={IMAGES.svcGeneral}
                  alt={t.alt[IMAGES.svcGeneral.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 50vw, 42vw"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>

          {/* The text sits in the composition's remaining track rather than
              under it: on a wide screen the reader takes the picture and the
              explanation in one movement. */}
          <div className="col-span-12 lg:col-span-6 lg:col-start-7 lg:self-center lg:pl-6">
            <ul className="border-t border-rule">
              {copy.points.map((point) => (
                <li key={point.title} className="border-b border-rule py-5 md:py-6">
                  <h3 data-reveal-el className="t-h4">
                    {point.title}
                  </h3>
                  <p data-reveal-el className="t-body mt-2 max-w-md text-[0.9375rem]">
                    {point.desc}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

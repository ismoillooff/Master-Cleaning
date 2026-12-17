"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { useScrollAssembly, useParallax, useReveal } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Professional equipment — MEDIUM motion.
 *
 * The supporting frames start offset to either side and move into exact
 * alignment around the main photograph: the assembly move, applied to a
 * magazine spread. Once locked, a small parallax separates them into planes —
 * travel stays under ~10% of image height, past which parallax stops reading
 * as depth and starts reading as drift.
 */
/**
 * @param index Overrides the section number. Three pages now run their own
 *   numbering, and a hard-coded value would put the measure rail out of order
 *   on two of them. Same argument as `Process`; the machinery, the
 *   photography and the copy are the same company fact on every page, so a
 *   second equipment spread would be a second thing to keep true.
 */
export function Equipment({ t, index }: { t: Dictionary; index?: string }) {
  const root = useRef<HTMLElement>(null);

  useScrollAssembly(root, { start: "top 74%", stagger: 0.1 });
  useParallax(root);
  useReveal(root, { start: "top 68%", stagger: 0.05, y: 18 });

  return (
    <section ref={root} className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={index ?? t.equipment.index}
          label={t.equipment.label}
          lines={t.equipment.heading}
          lead={t.equipment.lead}
          align="between"
        />

        {/* Grid columns only — the side frames sit in their own tracks rather
            than being absolutely positioned, so the spread reflows correctly
            at every breakpoint instead of collapsing. */}
        <div className="mt-16 grid grid-cols-12 items-center gap-4 md:mt-24 md:gap-5">
          <div
            data-assemble="left"
            data-assemble-d="120"
            data-assemble-i="0"
            data-parallax="9"
            className="order-2 col-span-6 lg:order-1 lg:col-span-2"
          >
            <Figure
              slot={IMAGES.equipmentDetail}
              alt={t.alt["equipment-detail"]}
              pendingLabel={t.media.pending}
              sizes="(max-width: 1024px) 50vw, 18vw"
              className="aspect-square w-full rounded-[16px]"
            />
          </div>

          <div
            data-assemble="up"
            data-assemble-d="70"
            data-assemble-i="1"
            data-parallax="4"
            className="order-1 col-span-12 lg:order-2 lg:col-span-8"
          >
            <Figure
              slot={IMAGES.equipmentMain}
              alt={t.alt["equipment-main"]}
              pendingLabel={t.media.pending}
              sizes="(max-width: 1024px) 100vw, 66vw"
              className="aspect-[4/3] w-full rounded-[24px]"
            />
          </div>

          <div
            data-assemble="right"
            data-assemble-d="120"
            data-assemble-i="2"
            data-parallax="-8"
            className="order-3 col-span-6 lg:col-span-2"
          >
            <Figure
              slot={IMAGES.svcFloors}
              alt={t.alt["service-floors"]}
              pendingLabel={t.media.pending}
              sizes="(max-width: 1024px) 50vw, 18vw"
              className="aspect-square w-full rounded-[16px]"
            />
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-x-16 border-t border-rule md:mt-28 md:grid-cols-2">
          {t.equipment.items.map((item) => (
            <article
              key={item.title}
              data-reveal-el
              className="border-b border-rule py-7 md:py-9"
            >
              <h3 className="t-h4">{item.title}</h3>
              <p className="t-body mt-3 max-w-md text-[1rem]">{item.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import Link from "next/link";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { useScrollAssembly, useReveal } from "@/lib/motion-hooks";
import { cx } from "@/lib/cx";
import type { ServiceCardView } from "@/lib/public/view";
import type { Dictionary, Locale } from "@/content";

/**
 * Services — the clearest statement of the assembly language.
 *
 * The six panels are laid out on a deliberately uneven composition (7/5 with
 * a tall anchor, then 5/7, then a full-width band). They arrive from opposing
 * edges and lock into that composition; the labels only fade up once the
 * panels have landed, so the reader sees the structure form before it is
 * annotated.
 *
 * No three-equal-column row anywhere: that layout is the single most reliable
 * tell of a template.
 */

const PANELS = [
  {
    slot: IMAGES.svcGeneral,
    span: "lg:col-span-7 lg:row-span-2",
    aspect: "aspect-[4/3] lg:aspect-auto lg:h-full",
    from: "left",
    distance: 130,
  },
  {
    slot: IMAGES.svcPostConstruction,
    span: "lg:col-span-5",
    aspect: "aspect-[4/3]",
    from: "right",
    distance: 130,
  },
  {
    slot: IMAGES.svcFacade,
    span: "lg:col-span-5",
    aspect: "aspect-[4/3]",
    from: "right",
    distance: 100,
  },
  {
    slot: IMAGES.svcMarble,
    span: "lg:col-span-5",
    aspect: "aspect-[3/4]",
    from: "left",
    distance: 110,
  },
  {
    slot: IMAGES.svcFloors,
    span: "lg:col-span-7",
    aspect: "aspect-[16/10]",
    from: "right",
    distance: 110,
  },
  {
    slot: IMAGES.svcOutsourcing,
    span: "lg:col-span-12",
    aspect: "aspect-[16/9] lg:aspect-[21/9]",
    from: "up",
    distance: 90,
  },
] as const;

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="shrink-0">
      <path
        d="M3 13 13 3M6 3h7v7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function Services({
  t,
  locale,
  services,
}: {
  t: Dictionary;
  locale: Locale;
  services: ServiceCardView[];
}) {
  const root = useRef<HTMLElement>(null);

  useScrollAssembly(root, { start: "top 76%", stagger: 0.09 });
  // Labels arrive after the panels have locked.
  useReveal(root, { start: "top 62%", stagger: 0.06, y: 18 });

  if (services.length === 0) return null;

  return (
    <section id="xizmatlar" className="section-y [overflow-x:clip]">
      <div className="shell" ref={root as React.RefObject<HTMLDivElement>}>
        <SectionHead
          index={t.services.index}
          label={t.services.label}
          lines={t.services.heading}
          lead={t.services.lead}
          align="between"
        />

        <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-2 md:mt-24 lg:grid-cols-12 lg:gap-5">
          {services.map((service, i) => {
            // The composition repeats past its length rather than running out:
            // an eighth service added in the panel gets the first panel's
            // shape, which is a rhythm the reader already knows, instead of
            // crashing on an undefined slot.
            const panel = PANELS[i % PANELS.length];
            return (
              <Link
                key={service.id}
                href={`/${locale}/xizmatlar/${service.slug}`}
                data-assemble={panel.from}
                data-assemble-d={panel.distance}
                data-assemble-i={i}
                className={cx(
                  "group relative block overflow-hidden rounded-[20px] bg-surface",
                  panel.span,
                )}
              >
                <Figure
                  slot={panel.slot}
                  cms={service.image}
                  alt={service.title}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 58vw"
                  className={cx("w-full", panel.aspect)}
                  imageClassName="transition-transform duration-[600ms] [transition-timing-function:var(--ease-expo)] group-hover:scale-[1.03]"
                />

                {/* Single directional scrim — enough to hold white type, not a
                    decorative gradient. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%]"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(7,16,27,0.86) 0%, rgba(7,16,27,0.34) 46%, rgba(7,16,27,0) 100%)",
                  }}
                />

                <span
                  data-reveal-el
                  className="t-label tnum absolute left-6 top-6 text-white/85"
                >
                  {service.number || String(i + 1).padStart(2, "0")}
                </span>

                <div
                  data-reveal-el
                  className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-6 lg:p-8"
                >
                  <div>
                    <h3 className="t-h3 text-white transition-transform duration-[400ms] [transition-timing-function:var(--ease-expo)] group-hover:-translate-y-0.5">
                      {service.title}
                    </h3>
                    <p className="mt-3 max-w-md text-[1.0625rem] leading-[1.5] text-white/72">
                      {service.summary}
                    </p>
                  </div>
                  <span className="mb-1 shrink-0 text-white/80 transition-transform duration-[400ms] [transition-timing-function:var(--ease-expo)] group-hover:translate-x-1">
                    <Arrow />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

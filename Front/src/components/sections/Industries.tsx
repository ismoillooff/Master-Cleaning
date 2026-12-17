"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import type { Dictionary } from "@/content";

/**
 * Where Clean Master works — set entirely in type.
 *
 * An icon grid here would say nothing: there is no meaningful icon for "bank"
 * that a reader learns anything from, and ten of them would be the most
 * template-looking block on the page. The names themselves, large, are the
 * content.
 *
 * The three rows drift horizontally at different rates as the section passes.
 * The movement is scroll-linked rather than an auto-playing marquee, so
 * nothing moves while the reader is still, and there is no loop seam to hide.
 */

const ROWS = [
  { speed: -140, size: "text-[clamp(2rem,5.4vw,4.5rem)]", tone: "text-ink" },
  { speed: 190, size: "text-[clamp(1.75rem,4.4vw,3.5rem)]", tone: "text-ink/35" },
  { speed: -95, size: "text-[clamp(1.5rem,3.6vw,2.75rem)]", tone: "text-blue" },
];

export function Industries({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const rows = gsap.utils.toArray<HTMLElement>("[data-strip]", root.current!);

        const tweens = rows.map((row, i) => {
          const distance = ROWS[i]?.speed ?? 0;
          return gsap.fromTo(
            row,
            { x: -distance / 2 },
            {
              x: distance / 2,
              ease: "none",
              scrollTrigger: {
                trigger: root.current,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.8,
              },
            },
          );
        });

        return () => {
          tweens.forEach((tw) => {
            tw.scrollTrigger?.kill();
            tw.kill();
          });
          gsap.set(rows, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  // Split the list across three rows, then repeat each so the drift never
  // exposes an empty edge.
  const chunks = [
    t.industries.items.slice(0, 4),
    t.industries.items.slice(4, 7),
    t.industries.items.slice(7),
  ];

  return (
    <section
      ref={root}
      aria-labelledby="industries-heading"
      className="section-y overflow-hidden bg-mist"
    >
      <div className="shell">
        <p className="t-label text-muted">{t.industries.label}</p>
        <h2 id="industries-heading" className="sr-only">
          {t.industries.heading}
        </h2>
      </div>

      <div className="mt-10 space-y-4 md:mt-16 md:space-y-6">
        {chunks.map((items, rowIndex) => (
          <div
            key={rowIndex}
            data-strip
            className="flex w-max items-center gap-8 will-change-transform md:gap-14"
          >
            {[...items, ...items, ...items].map((item, i) => (
              <span
                key={`${item}-${i}`}
                aria-hidden={i >= items.length ? "true" : undefined}
                className={`flex shrink-0 items-center gap-8 whitespace-nowrap font-medium tracking-[-0.04em] md:gap-14 ${ROWS[rowIndex].size} ${ROWS[rowIndex].tone}`}
              >
                {item}
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue/40"
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

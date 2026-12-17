"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { cx } from "@/lib/cx";
import type { Dictionary } from "@/content";

/**
 * Object types — LOW motion.
 *
 * Twelve building types, set as type. No icons: a bank and a clinic and a
 * warehouse do not have meaningful icons, and inventing three would produce
 * the pictogram grid that marks a template — twelve identical tiles, each with
 * a generic glyph, all saying the same thing at the same volume.
 *
 * The list is arranged as one continuous typographic run so it reads as
 * RANGE — the point being the breadth, not any single entry. Every other row
 * is nudged with a hanging indent so the column has a rhythm rather than a
 * flush left edge, and each item's index is set in the same mono the rest of
 * the site uses for measurements.
 */
export function ObjectTypes({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.servicesPage.objectTypes;

  return (
    <section ref={root} className="section-y bg-mist [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          lead={copy.lead}
          align="between"
        />

        <Reveal variant="up" stagger={0.04} className="mt-14 md:mt-20">
          <ul className="border-t border-rule">
            {copy.items.map((item, i) => (
              <li
                key={item}
                data-stagger
                className={cx(
                  "flex items-baseline gap-5 border-b border-rule py-4 md:gap-8 md:py-5",
                  // A hanging indent on alternate rows: the eye is given a
                  // reason to travel down the list instead of stopping at the
                  // first three, and it costs no extra ink.
                  i % 2 === 1 && "md:pl-[6%]",
                )}
              >
                <span className="t-label tnum shrink-0 text-muted/60">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[clamp(1.125rem,2.4vw,1.75rem)] font-medium leading-[1.2] tracking-[-0.028em] text-ink">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

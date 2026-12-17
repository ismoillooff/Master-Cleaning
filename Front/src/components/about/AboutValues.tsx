"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { useLineGrow, useReveal } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Principles — LOW motion, deliberately the quietest block on the page.
 *
 * ── FIVE WORDS, NOT FIVE CARDS ───────────────────────────────────────────
 * Values are where corporate pages go to look identical: five tiles, five
 * icons, five abstractions. This section refuses all three. There are no
 * icons because responsibility, control and order do not have pictures, and
 * inventing three glyphs would produce the pictogram grid that marks a
 * template. There are no cards because a bordered box around a single word
 * adds nothing but a border.
 *
 * So each principle is one large word on its own rule with a single sentence
 * of what it means operationally — "the process is supervised", not "we
 * strive for excellence". Every line here describes something the rest of the
 * page has already shown happening.
 *
 * ── MOTION ───────────────────────────────────────────────────────────────
 * Rules draw, the word arrives, the sentence follows. It comes after the
 * page's loudest section and before the partner strip, so it is scored as a
 * trough on purpose — a page held at full intensity has no intensity.
 */
export function AboutValues({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.values;

  useLineGrow(root, { start: "top 84%", stagger: 0.09 });
  useReveal(root, { start: "top 80%", stagger: 0.07, y: 26 });

  return (
    <section ref={root} className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead index={copy.index} label={copy.label} lines={copy.heading} />

        <ul className="mt-16 md:mt-24">
          {copy.items.map((item) => (
            <li
              key={item.title}
              className="relative grid grid-cols-1 gap-y-3 py-8 md:grid-cols-12 md:gap-x-10 md:py-10"
            >
              <span
                data-line
                aria-hidden="true"
                className="absolute inset-x-0 top-0 block h-px bg-rule"
              />
              <h3
                data-reveal-el
                className="text-[clamp(1.5rem,3.2vw,2.5rem)] font-medium leading-[1.05] tracking-[-0.04em] text-ink md:col-span-5 lg:col-span-4"
              >
                {item.title}
              </h3>
              <p
                data-reveal-el
                className="t-body max-w-xl md:col-span-7 md:self-center lg:col-span-8"
              >
                {item.desc}
              </p>
            </li>
          ))}
          <span aria-hidden="true" className="block h-px w-full bg-rule" />
        </ul>
      </div>
    </section>
  );
}

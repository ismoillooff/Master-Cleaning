"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { useScrollAssembly, useLineGrow, useReveal } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Outsourcing capacity — HIGH motion, the page's loudest section.
 *
 * ── WHY IT IS BUILT RATHER THAN REUSED ───────────────────────────────────
 * The homepage has an outsourcing section and it is a sales pitch: a dark
 * field that arrives by scrubbed opacity, a scrubbed statement, six rows of
 * benefits. This page needs the same subject answered as a CAPACITY question
 * — which roles can be staffed, on what shift pattern, under whose control —
 * and it is arriving straight after a dark control section, so a second
 * scrubbed darkening would be two dark fields in a row with a colour change
 * between them.
 *
 * So the field here is light and the emphasis is typographic: one very large
 * "200+" behind the rows, the rows themselves entering from alternating
 * edges. Same fact, same data, opposite treatment — which is what keeps the
 * two pages from reading as one page printed twice.
 *
 * ── THE FIGURE IS CAPACITY ───────────────────────────────────────────────
 * The heading says "from 50 to 200+", the note says the composition is
 * adjusted during the contract. Neither says this is how many people work at
 * Clean Master, because that number has not been supplied.
 */
export function AboutOutsourcing({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.outsourcing;

  useScrollAssembly(root, { start: "top 74%", stagger: 0.07 });
  useLineGrow(root, { start: "top 78%", stagger: 0.05 });
  useReveal(root, { start: "top 70%", stagger: 0.05, y: 18 });

  return (
    <section
      ref={root}
      id="outsourcing"
      className="relative section-y bg-mist [overflow-x:clip]"
    >
      {/*
        The figure, set as a field rather than as a statistic. Sized in vw and
        clipped by the section so it reads as a watermark the layout sits on,
        not as a headline competing with the real one. `select-none` and
        aria-hidden because it is the same "200+" the heading already says —
        a screen reader announcing it twice would be noise.
      */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[4vw] bottom-[6%] select-none text-[26vw] font-semibold leading-[0.78] tracking-[-0.06em] text-ink/[0.045] lg:bottom-[10%] lg:text-[22vw]"
      >
        {copy.big}
      </span>

      <div className="shell relative">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          lead={copy.lead}
          align="between"
        />

        <p className="t-label mt-16 text-muted md:mt-24">{copy.rolesLabel}</p>

        <ul className="mt-6 border-t border-rule-strong">
          {copy.capabilities.map((item, i) => (
            <li
              key={item.title}
              data-assemble={i % 2 === 0 ? "left" : "right"}
              data-assemble-d="60"
              data-assemble-i={i}
              className="relative grid grid-cols-1 gap-y-2 border-b border-rule py-6 md:grid-cols-12 md:gap-x-8 md:py-8"
            >
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[2px] w-8 bg-blue"
              />
              <h3 className="t-h4 md:col-span-5 lg:col-span-4">{item.title}</h3>
              <p className="t-body max-w-xl text-[0.9375rem] md:col-span-7 lg:col-span-8">
                {item.desc}
              </p>
            </li>
          ))}
        </ul>

        <p data-reveal-el className="mt-8 max-w-xl text-[0.9375rem] leading-[1.5] text-muted">
          {copy.note}
        </p>
      </div>
    </section>
  );
}

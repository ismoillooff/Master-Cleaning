"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { ScrollHighlightText } from "@/components/motion/ScrollHighlightText";
import { useReveal, useLineGrow } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Positioning — MEDIUM motion.
 *
 * The claim this page has to land first is that Clean Master is an organised
 * company rather than a crew, so the section is built as a claim followed by
 * its evidence: one statement that gains weight as it is read, then the four
 * kinds of work the company actually organises.
 *
 * The statement is the site's one scrubbed text effect, borrowed from the
 * homepage's dark section. Reusing it here rather than inventing a second
 * text treatment is the point — a page that introduces a new way of animating
 * words every time it wants emphasis reads as a demo, not as a company.
 *
 * The four scopes are a rule-and-row list, not cards. Four bordered boxes
 * would say "these are four products"; four rows under one rule say "this is
 * the range of one operation", which is the actual claim.
 */
export function AboutStory({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.story;

  useLineGrow(root, { start: "top 78%", stagger: 0.06 });
  useReveal(root, { start: "top 76%", stagger: 0.06, y: 22 });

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

        {/* Deliberately large and deliberately short. A scrubbed paragraph
            makes reading feel like operating a machine; a scrubbed sentence
            reads as emphasis. */}
        <ScrollHighlightText
          text={copy.statement}
          accent={copy.statementAccent}
          className="mt-16 max-w-[22ch] text-[clamp(1.75rem,3.6vw,3rem)] font-medium leading-[1.14] tracking-[-0.035em] text-ink md:mt-24 md:max-w-[26ch]"
          start="top 78%"
          end="top 38%"
        />

        <ul className="mt-16 grid grid-cols-1 border-t border-rule md:mt-20 md:grid-cols-2 md:gap-x-16">
          {copy.scope.map((item) => (
            <li key={item.title} className="relative border-b border-rule py-7 md:py-9">
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[2px] w-8 bg-blue"
              />
              <h3 data-reveal-el className="t-h4">
                {item.title}
              </h3>
              <p data-reveal-el className="t-body mt-3 max-w-md text-[0.9375rem]">
                {item.desc}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

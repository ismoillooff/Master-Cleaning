"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { useLineGrow } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * How every service is organised — LOW motion.
 *
 * This is where a template would put certification badges. There are none, and
 * none are invented: no ISO number, no eco mark, no safety credential, because
 * nobody has produced one. What the company can actually evidence is its
 * OPERATING ORDER, and six honest operational steps are worth more to a
 * corporate buyer than a row of logos they cannot verify.
 *
 * Set as a matrix rather than cards: the six items are stages of one procedure,
 * and boxing them would present them as six independent features.
 */
export function ServiceStandards({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.servicesPage.standards;

  useLineGrow(root, { start: "top 78%", stagger: 0.06 });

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

        <dl className="mt-14 grid grid-cols-1 gap-x-[clamp(24px,3vw,56px)] sm:grid-cols-2 md:mt-20 lg:grid-cols-3">
          {copy.items.map((item, i) => (
            <div key={item.num} className="relative pt-6 md:pt-7">
              <span
                data-line
                aria-hidden="true"
                className="absolute inset-x-0 top-0 block h-px bg-rule"
              />
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[3px] w-9 bg-blue"
              />

              <Reveal variant="up" delay={i * 0.04}>
                <div className="pb-9 md:pb-11">
                  <dt className="flex items-baseline gap-4">
                    <span className="t-label tnum text-muted">{item.num}</span>
                    <span className="t-h4 text-ink">{item.title}</span>
                  </dt>
                  <dd className="t-body mt-3.5 max-w-sm">{item.desc}</dd>
                </div>
              </Reveal>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

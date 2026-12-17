"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Counter } from "@/components/ui/Counter";
import { useScrollAssembly, useLineGrow } from "@/lib/motion-hooks";
import type { Dictionary } from "@/content";

/**
 * Scale — LOW-MEDIUM motion.
 *
 * ── WHY THIS IS NOT THE HOMEPAGE'S STATS ROW ─────────────────────────────
 * The homepage sets the same four figures in a single four-column band, where
 * they work as a glance: a reader two screens into the site wants scale, not
 * detail. Here the reader has chosen to find out what the company is, and the
 * figures need their footnotes — above all "50–200+", which is OUTSOURCING
 * CAPACITY and not headcount, and which a bare number invites a visitor to
 * misread as the size of the company.
 *
 * So the same data is set as a ledger: one row per figure, the number in its
 * own column, the meaning beside it, the qualification underneath. It is the
 * one layout where a footnote does not look like an apology.
 *
 * ── MOTION ───────────────────────────────────────────────────────────────
 * Rules draw first, then the figures land against them — the assembly, scored
 * quietly, because this section sits between two that carry more weight.
 * Travel is 44px rather than the 110px used elsewhere: the subject is
 * precision, so the movement should look measured rather than thrown.
 */
export function AboutScale({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.scale;

  useLineGrow(root, { start: "top 82%", stagger: 0.08 });
  useScrollAssembly(root, { start: "top 76%", stagger: 0.09 });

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

        <dl className="mt-16 md:mt-24">
          {copy.stats.map((stat, i) => (
            <div
              key={stat.label}
              className="relative grid grid-cols-1 gap-y-3 pb-9 pt-7 md:grid-cols-12 md:gap-x-8 md:pb-11 md:pt-9"
            >
              <span
                data-line
                aria-hidden="true"
                className="absolute inset-x-0 top-0 block h-px bg-rule-strong"
              />
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[3px] w-10 bg-blue"
              />

              <dd
                data-assemble={i % 2 === 0 ? "left" : "right"}
                data-assemble-d="44"
                data-assemble-i={i}
                className="md:col-span-5 lg:col-span-4"
              >
                {stat.countUp !== null ? (
                  <span className="t-stat block text-ink">
                    <Counter value={stat.countUp} suffix={stat.suffix} />
                  </span>
                ) : (
                  <span
                    className={
                      // A word is not a figure and must not be set as one:
                      // "Supervisor" at 72px beside "7+" reads as a shout.
                      stat.display.length > 7
                        ? "block text-[clamp(1.625rem,3vw,2.5rem)] font-medium leading-[1.05] tracking-[-0.04em] text-ink"
                        : "t-stat block text-ink"
                    }
                  >
                    {stat.display}
                  </span>
                )}
              </dd>

              <div className="md:col-span-7 lg:col-span-8 lg:pl-4">
                <dt className="text-[1.0625rem] leading-[1.4] text-ink md:text-[1.1875rem]">
                  {stat.label}
                </dt>
                {/* The qualification, and the reason this layout exists. */}
                <p className="mt-2 max-w-lg text-[0.9375rem] leading-[1.5] text-muted">
                  {stat.note}
                </p>
              </div>
            </div>
          ))}
          <span aria-hidden="true" className="block h-px w-full bg-rule-strong" />
        </dl>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { useScrollAssembly, useLineGrow } from "@/lib/motion-hooks";
import { Counter } from "@/components/ui/Counter";
import type { StatView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Company scale.
 *
 * Motion hierarchy marks this section LOW: it sits immediately after the
 * hero's long cinematic sequence, and a second elaborate performance here
 * would blunt both. So the assembly is small — the rules draw themselves
 * first, then the figures lock into the grid behind them.
 *
 * Displacement is deliberately ~60px rather than the 110px used elsewhere:
 * the point is precision, not travel.
 */
export function Trust({ t, stats }: { t: Dictionary; stats: StatView[] }) {
  const root = useRef<HTMLElement>(null);

  /**
   * Django's figures, or the built-in ones if it has none.
   *
   * This is one of two places on the site with a content fallback, and the
   * reason is structural rather than editorial: this section carries
   * `data-hero-next`, the marker the hero's exit animation hands off to. An
   * empty stats table would remove the section and leave the hero animating
   * into nothing. The moment the admin adds a single figure, Django wins
   * outright — there is no merge.
   */
  const figures: StatView[] =
    stats.length > 0
      ? stats
      : t.trust.stats.map((stat, i) => ({ id: `local-${i}`, ...stat }));

  // Rules first…
  useLineGrow(root, { start: "top 80%", stagger: 0.07 });
  // …then the figures land against them.
  useScrollAssembly(root, { start: "top 74%", stagger: 0.09 });

  return (
    <section
      ref={root}
      id="ishonch"
      // Opaque and above the hero: when this section directly follows the
      // hero it is pulled up over the held video frame, so it has to be
      // something the footage cannot show through. The rounded top, the lift
      // and the shadow that sells the slide all come from the sibling rule in
      // globals.css — so when the partner marquee takes this place, the
      // treatment goes with it and none of it is left stranded here.
      data-hero-next
      className="relative z-10 bg-paper section-y [overflow-x:clip]"
      aria-label={t.trust.label}
    >
      <div className="shell">
        <p className="t-label text-muted">{t.trust.label}</p>

        <dl className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4">
          {figures.map((stat, i) => (
            <div key={stat.id} className="relative pt-6 lg:pr-8">
              {/* Divider — scaled, never width-animated */}
              <span
                data-line
                aria-hidden="true"
                className="absolute inset-x-0 top-0 block h-px bg-rule lg:right-8"
              />
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[3px] w-10 bg-blue"
              />

              <dd
                data-assemble={i % 2 === 0 ? "left" : "right"}
                data-assemble-d="60"
                data-assemble-i={i}
                className="t-stat text-ink"
              >
                {stat.countUp !== null ? (
                  <Counter value={stat.countUp} suffix={stat.suffix} />
                ) : (
                  <span
                    className={
                      // "Professional" is a word, not a figure — it must not
                      // be set at 72px next to numbers that are.
                      stat.display.length > 5
                        ? "block text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.05]"
                        : "tnum"
                    }
                  >
                    {stat.display}
                  </span>
                )}
              </dd>

              <dt className="mt-4 max-w-[16ch] text-[1.0625rem] leading-[1.4] text-muted">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

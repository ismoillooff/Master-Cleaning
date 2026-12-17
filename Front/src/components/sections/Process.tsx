"use client";

import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { SectionHead } from "@/components/ui/SectionHead";
import { useScrollAssembly } from "@/lib/motion-hooks";
import { cx } from "@/lib/cx";
import type { ProcessStepView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Working process — MEDIUM motion.
 *
 * The five steps arrive slightly spread and lock onto a single vertical
 * timeline; a scrubbed rule fills behind them as the reader descends. The
 * fill is one `scaleY` on one element, so the whole progress effect costs a
 * single compositor transform rather than a style write per step.
 */
/**
 * @param index Overrides the section number. The services page runs its own
 *   sequence, and a hard-coded "06" there would put the rail out of order.
 */
export function Process({
  t,
  index,
  steps,
}: {
  t: Dictionary;
  index?: string;
  steps: ProcessStepView[];
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  /**
   * Django's steps, or the built-in ones if it has none.
   *
   * The second and last content fallback on the site. The scroll-driven
   * progress rail below is built from the step count; with zero steps the
   * section would collapse to a heading over an empty list rather than
   * disappear cleanly, so the built-in sequence stands in until the admin
   * publishes one. Any published step replaces the whole set.
   */
  const list =
    steps.length > 0
      ? steps
      : t.process.steps.map((step, i) => ({
          id: `local-${i}`,
          number: step.num,
          title: step.title,
          description: step.desc,
        }));

  useScrollAssembly(root, { start: "top 78%", stagger: 0.08 });

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const list = root.current!.querySelector<HTMLElement>("[data-steps]");
        const fill = root.current!.querySelector<HTMLElement>("[data-progress]");
        const steps = gsap.utils.toArray<HTMLElement>("[data-step]", root.current!);
        if (!list || !fill) return;

        gsap.set(fill, { scaleY: 0, transformOrigin: "top center" });

        const fillTween = gsap.to(fill, {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: list,
            start: "top 60%",
            end: "bottom 70%",
            scrub: 0.4,
          },
        });

        const triggers: ScrollTrigger[] = steps.map((step, i) =>
          ScrollTrigger.create({
            trigger: step,
            start: "top 64%",
            end: "bottom 48%",
            onToggle: (self) => {
              if (self.isActive) setActive(i);
            },
          }),
        );

        return () => {
          fillTween.scrollTrigger?.kill();
          fillTween.kill();
          triggers.forEach((tr) => tr.kill());
          gsap.set(fill, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={index ?? t.process.index}
          label={t.process.label}
          lines={t.process.heading}
        />

        <div data-steps className="relative mt-16 md:mt-24">
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-[11px] top-0 w-px bg-rule sm:left-[15px] lg:left-[calc(16.6667%-1px)]"
          >
            <div data-progress className="h-full w-full origin-top bg-blue" />
          </div>

          <ol>
            {list.map((step, i) => {
              const isActive = i === active;
              return (
                <li
                  key={step.id}
                  data-step
                  data-assemble={i % 2 === 0 ? "left" : "right"}
                  data-assemble-d="70"
                  data-assemble-i={i}
                  className="relative grid grid-cols-1 gap-y-3 py-8 pl-10 sm:pl-14 md:py-11 lg:grid-cols-12 lg:gap-x-8 lg:pl-0"
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      "absolute left-[5px] top-[2.6rem] h-3 w-3 rounded-full border-2 bg-white",
                      "transition-colors duration-500 sm:left-[9px] md:top-[3.35rem]",
                      "lg:left-[calc(16.6667%-7px)]",
                      isActive ? "border-blue" : "border-rule-strong",
                    )}
                  />

                  <div className="lg:col-span-2">
                    <span
                      className={cx(
                        "t-label tnum inline-block origin-left transition-[color,transform] duration-500",
                        "[transition-timing-function:var(--ease-expo)]",
                        isActive ? "scale-125 text-blue" : "text-muted",
                      )}
                    >
                      {step.number}
                    </span>
                  </div>

                  <div className="lg:col-span-9 lg:col-start-4">
                    <h3
                      className={cx(
                        "t-h3 transition-colors duration-500",
                        isActive ? "text-ink" : "text-ink/40",
                      )}
                    >
                      {step.title}
                    </h3>
                    <p
                      className={cx(
                        "t-body mt-3 max-w-2xl transition-colors duration-500",
                        isActive ? "text-muted" : "text-muted/45",
                      )}
                    >
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

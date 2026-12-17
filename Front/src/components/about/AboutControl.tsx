"use client";

import { useRef } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { usePinnedStory, useLineGrow, useReveal } from "@/lib/motion-hooks";
import { cx } from "@/lib/cx";
import type { Dictionary } from "@/content";

/**
 * Quality control — MEDIUM-HIGH motion, and the page's trust section.
 *
 * ── WHY THIS IS NOT A SECOND NUMBERED TIMELINE ───────────────────────────
 * The obvious build is a vertical progression with a blue rule filling as the
 * reader descends. The site already has exactly that, one section below, and
 * it is the working process — five steps, a scrubbed fill, an active state.
 * Building the same device twice on one page would say the company has two
 * five-stage systems, and the reader would spend the second one wondering how
 * it differs from the first.
 *
 * So the process keeps the timeline and this section answers a different
 * question: WHO holds it. A sticky photograph of the supervisor and their
 * remit on the left; what gets verified before an object is handed back on
 * the right, each item taking focus as it is reached. The blue rule still
 * fills — but it fills beside a checklist, not beside a sequence, which is
 * the distinction the page is actually making.
 *
 * ── NO GUARANTEE LANGUAGE ────────────────────────────────────────────────
 * The copy says every stage is carried out under supervision. It does not say
 * the result is guaranteed or perfect: that is a claim with legal weight the
 * company has not made anywhere else, and an about page is not the place to
 * make one on its behalf.
 */
export function AboutControl({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const copy = t.aboutPage.control;

  const active = usePinnedStory(root, {
    selector: "[data-check]",
    start: "top 62%",
    end: "bottom 52%",
  });

  useLineGrow(root, { start: "top 80%", stagger: 0.06 });
  useReveal(root, { start: "top 74%", stagger: 0.06, y: 20 });

  return (
    <section ref={root} className="section-y bg-ink text-white [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          lead={copy.lead}
          tone="dark"
          align="between"
        />

        <div className="mt-16 grid grid-cols-1 gap-12 md:mt-24 lg:grid-cols-12 lg:gap-x-16">
          {/*
            Native `position: sticky`, not a ScrollTrigger pin — it cooperates
            with Lenis, survives a resize without a refresh, and degrades to a
            plain stacked block on mobile with no second code path.
          */}
          <div className="lg:col-span-5 lg:sticky lg:top-[calc(var(--hero-media-top)+24px)] lg:self-start">
            <div
              data-image-reveal="up"
              className="relative aspect-[4/5] w-full overflow-hidden rounded-[22px] lg:aspect-[3/4]"
            >
              <div data-image-reveal-inner className="absolute inset-0">
                <Figure
                  slot={IMAGES.aboutControl}
                  alt={t.alt[IMAGES.aboutControl.id]}
                  pendingLabel={t.media.pending}
                  tone="dark"
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="h-full w-full"
                />
              </div>
            </div>

            <div className="relative mt-8 border-t border-rule-invert pt-5">
              <span
                data-line
                aria-hidden="true"
                className="absolute left-0 top-0 block h-[3px] w-10 bg-blue"
              />
              <h3 data-reveal-el className="t-h4 text-white">
                {copy.role.title}
              </h3>
              <p data-reveal-el className="t-body mt-3 max-w-md text-[0.9375rem] text-white/65">
                {copy.role.desc}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="t-label text-white/45">{copy.checksLabel}</p>

            <ol className="relative mt-8">
              {/* The rule the checklist hangs from. Static here — the fill
                  belongs to the process timeline below, and two filling rules
                  on one page is one too many. */}
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 top-0 w-px bg-white/12"
              />

              {copy.checks.map((check, i) => {
                const isActive = i === active;
                return (
                  <li
                    key={check.num}
                    data-check
                    className="relative py-6 pl-8 md:py-7 md:pl-10"
                  >
                    <span
                      aria-hidden="true"
                      className={cx(
                        "absolute left-[-3px] top-[2rem] h-[7px] w-[7px] rounded-full transition-colors duration-500 md:top-[2.3rem]",
                        isActive ? "bg-blue" : "bg-white/25",
                      )}
                    />
                    <span
                      className={cx(
                        "t-label tnum inline-block origin-left transition-[color,transform] duration-500",
                        "[transition-timing-function:var(--ease-expo)]",
                        isActive ? "scale-110 text-blue" : "text-white/40",
                      )}
                    >
                      {check.num}
                    </span>
                    <h3
                      className={cx(
                        "mt-2 text-[1.125rem] font-medium leading-[1.2] tracking-[-0.025em] transition-colors duration-500 md:text-[1.3125rem]",
                        isActive ? "text-white" : "text-white/45",
                      )}
                    >
                      {check.title}
                    </h3>
                    <p
                      className={cx(
                        "mt-2 max-w-lg text-[0.9375rem] leading-[1.5] transition-colors duration-500",
                        isActive ? "text-white/70" : "text-white/35",
                      )}
                    >
                      {check.desc}
                    </p>
                  </li>
                );
              })}
            </ol>

            <p data-reveal-el className="mt-8 border-t border-rule-invert pt-6 text-[1.0625rem] leading-[1.45] text-white/75">
              {copy.note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

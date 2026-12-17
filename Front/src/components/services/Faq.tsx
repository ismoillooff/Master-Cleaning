"use client";

import { useRef, useState } from "react";
import { SectionHead } from "@/components/ui/SectionHead";
import { useLineGrow } from "@/lib/motion-hooks";
import { cx } from "@/lib/cx";
import type { FaqView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * FAQ — LOW motion.
 *
 * ── WHY NOT `<details>` ──────────────────────────────────────────────────
 * `<details>`/`<summary>` is the right default and it is not used here for one
 * reason: it cannot animate its own height, so an accordion built on it either
 * snaps open or needs the same JS this component already has. With the state
 * in React the panel can be a CSS grid row travelling 0fr → 1fr, which
 * animates smoothly at any content length without measuring anything.
 * Everything `<details>` gives for free is restored explicitly below —
 * `<button aria-expanded>`, `aria-controls`, `role="region"`, real focus.
 *
 * ── WHY THE ANSWERS ARE NOT PRECISE ──────────────────────────────────────
 * The two questions every visitor asks are "how much" and "how long", and the
 * answer to both is genuinely "it depends on the object". Inventing a price
 * per square metre or a two-day turnaround would be a business rule nobody has
 * set, so the answers say what actually determines the figure and that the
 * survey is free. A wrong number here is a lost client at the site visit.
 *
 * Hairline rows only. Twelve questions in twelve cards is a wall of borders
 * where the reader is trying to find one sentence.
 */
export function Faq({ t, items }: { t: Dictionary; items: FaqView[] }) {
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<number | null>(0);
  const copy = t.servicesPage.faq;

  useLineGrow(root, { start: "top 80%", stagger: 0.05 });

  // No published questions — no section. A heading over an empty accordion is
  // a section announcing its own absence (§34).
  if (items.length === 0) return null;

  return (
    <section ref={root} className="section-y [overflow-x:clip]">
      <div className="shell">
        <SectionHead
          index={copy.index}
          label={copy.label}
          lines={copy.heading}
          align="between"
        />

        <ul className="mx-auto mt-12 w-full max-w-4xl border-b border-rule md:mt-16">
          {items.map((item, i) => {
            const expanded = open === i;
            return (
              <li key={item.id} className="relative">
                <span
                  data-line
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 block h-px bg-rule"
                />

                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    aria-expanded={expanded}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => setOpen(expanded ? null : i)}
                    className="group flex w-full items-start gap-5 py-6 text-left md:gap-8 md:py-7"
                  >
                    <span className="t-label tnum mt-1.5 shrink-0 text-muted/70">
                      {String(i + 1).padStart(2, "0")}
                    </span>

                    <span
                      className={cx(
                        "flex-1 text-[1.0625rem] font-medium leading-[1.4] tracking-[-0.02em] md:text-[1.25rem]",
                        "transition-colors duration-200",
                        expanded ? "text-ink" : "text-ink group-hover:text-blue",
                      )}
                    >
                      {item.q}
                    </span>

                    {/* A plus that becomes a minus: one bar rotates, the other
                        does not. No icon swap, so nothing can flicker. */}
                    <span
                      aria-hidden="true"
                      className="relative mt-1.5 block h-[14px] w-[14px] shrink-0"
                    >
                      <span
                        className={cx(
                          "absolute left-0 top-1/2 block h-[1.5px] w-full -translate-y-1/2 transition-colors duration-200",
                          expanded ? "bg-blue" : "bg-ink",
                        )}
                      />
                      <span
                        className={cx(
                          "absolute left-1/2 top-0 block h-full w-[1.5px] -translate-x-1/2 origin-center",
                          "transition-[transform,background-color] duration-300",
                          "[transition-timing-function:var(--ease-expo)]",
                          expanded ? "scale-y-0 bg-blue" : "scale-y-100 bg-ink",
                        )}
                      />
                    </span>
                  </button>
                </h3>

                {/*
                  Grid-row height animation: `0fr → 1fr` interpolates without
                  the panel's own height ever being measured, so an answer of
                  any length opens at the same speed and a resize cannot leave
                  a stale max-height behind.
                */}
                <div
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  // `inert`, not `hidden`: `display: none` would kill the very
                  // transition this element exists for, while still removing
                  // the collapsed answer from the tab order and the
                  // accessibility tree — which is the part that matters.
                  inert={!expanded}
                  className={cx(
                    "grid transition-[grid-template-rows,opacity] duration-400",
                    "[transition-timing-function:var(--ease-expo)]",
                    expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    {/* The answer is sanitised HTML — Django runs it through a
                        strict whitelist on save (§106), so an editor may bold a
                        word without being able to inject a script. */}
                    <div
                      className="t-body max-w-2xl pb-7 md:pb-8 md:pl-[3.5rem] [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-3"
                      dangerouslySetInnerHTML={{ __html: item.a }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

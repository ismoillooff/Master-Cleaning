"use client";

import { useEffect, useId, useRef, useState } from "react";
import { gsap, MOTION } from "@/lib/motion";
import { SectionHead } from "@/components/ui/SectionHead";
import { Reveal } from "@/components/motion/Reveal";
import { Figure } from "@/components/media/Figure";
import { IMAGES, type ImageSlot } from "@/content/images";
import { cx } from "@/lib/cx";
import type { BeforeAfterView } from "@/lib/public/view";
import type { Dictionary } from "@/content";

/**
 * Before / after.
 *
 * For a cleaning company this is the proof section, so the control is built
 * rather than borrowed: the drag handle is a transparent `<input type="range">`
 * covering the frame, which gives pointer, touch and full keyboard control
 * correctly instead of re-implementing them with pointer maths that keyboard
 * users cannot reach.
 *
 * Only the "before" layer is clipped, so exactly one element changes per
 * frame and the clip is compositor work.
 */

/**
 * The build-time photographs, kept as the frame each category falls back to.
 *
 * They are design assets, not content: when the admin has published a pair for
 * a category, that pair wins outright. These only render the designed
 * placeholder while a category has no published pair, so switching tabs never
 * lands on an empty frame.
 */
const PAIRS: Record<string, { before: ImageSlot; after: ImageSlot }> = {
  "post-construction": {
    before: IMAGES.baPostConstructionBefore,
    after: IMAGES.baPostConstructionAfter,
  },
  facade: { before: IMAGES.baFacadeBefore, after: IMAGES.baFacadeAfter },
  marble: { before: IMAGES.baMarbleBefore, after: IMAGES.baMarbleAfter },
  floor: { before: IMAGES.baFloorBefore, after: IMAGES.baFloorAfter },
  general: { before: IMAGES.baGeneralBefore, after: IMAGES.baGeneralAfter },
};

/**
 * @param pairs Published pairs from Django. The tab bar is built from the
 *   categories that actually have one, so publishing a facade pair adds a
 *   "Fasad" tab and unpublishing the last one removes it.
 * @param index/label/lines/lead Override the framing only. The services page
 *   introduces this proof differently from the homepage, but the control, the
 *   categories and the photography are the same ones — a second slider built
 *   for the second page is a second thing to keep working.
 */
export function BeforeAfter({
  t,
  pairs,
  index,
  label,
  lines,
  lead,
}: {
  t: Dictionary;
  pairs: BeforeAfterView[];
  index?: string;
  label?: string;
  lines?: readonly string[];
  lead?: string;
}) {
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [position, setPosition] = useState(52);
  const sliderId = useId();
  const frame = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // One published pair per category — the first, which is the admin's own
  // ordering. The categories are the designed set; only those with a pair or a
  // designed placeholder are offered.
  const byCategory = new Map<string, BeforeAfterView>();
  for (const pair of pairs) {
    if (!byCategory.has(pair.category)) byCategory.set(pair.category, pair);
  }

  const categories = t.beforeAfter.categories.filter(
    (c) => byCategory.has(c.id) || PAIRS[c.id],
  );
  const category = categories[Math.min(categoryIndex, categories.length - 1)];
  const published = category ? byCategory.get(category.id) : undefined;
  const pair = category ? PAIRS[category.id] : undefined;

  /* Category changes wipe rather than cut. This section sits between two
     high-motion neighbours and is scored LOW, so the wipe is the only
     movement it owns.

     Declared BEFORE the empty-state return: an early return above a hook
     changes the hook order between "no categories" and "one category", which
     React cannot reconcile. */
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = frame.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.fromTo(
      el,
      { clipPath: "inset(0% 0% 0% 100%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: MOTION.ease.expo },
    );
  }, [categoryIndex]);

  // Nothing published and no designed frame for any category — say nothing
  // rather than render a slider over two placeholders (§34).
  if (!category || !pair) return null;

  return (
    <section className="section-y">
      <div className="shell">
        <SectionHead
          index={index ?? t.beforeAfter.index}
          label={label ?? t.beforeAfter.label}
          lines={lines ?? t.beforeAfter.heading}
          lead={lead ?? t.beforeAfter.lead}
          align="between"
        />

        <Reveal variant="fade" className="mt-12 md:mt-16">
          <div
            role="tablist"
            aria-label={t.beforeAfter.label}
            className="flex flex-wrap gap-x-1 gap-y-2 border-b border-rule"
          >
            {categories.map((c, i) => {
              const selected = i === categoryIndex;
              return (
                <button
                  key={c.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setCategoryIndex(i)}
                  className={cx(
                    "relative -mb-px px-4 py-3 text-[0.9375rem] tracking-[-0.01em]",
                    "border-b transition-colors duration-200",
                    selected
                      ? "border-blue text-ink"
                      : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </Reveal>

        <Reveal variant="clip" className="mt-10 overflow-hidden rounded-[24px]" late>
          <figure className="relative">
            <div
              ref={frame}
              className="relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/9]"
            >
              <div className="absolute inset-0">
                <Figure
                  slot={pair.after}
                  cms={published?.after}
                  alt={published?.title || t.alt[pair.after.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 90vw"
                  className="h-full w-full"
                />
              </div>

              <div
                className="absolute inset-0"
                style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
              >
                <Figure
                  slot={pair.before}
                  cms={published?.before}
                  alt={published?.title || t.alt[pair.before.id]}
                  pendingLabel={t.media.pending}
                  sizes="(max-width: 1024px) 100vw, 90vw"
                  className="h-full w-full"
                />
              </div>

              <span className="t-label absolute left-4 top-4 bg-ink/75 px-2.5 py-1.5 text-white backdrop-blur-sm">
                {t.beforeAfter.beforeBadge}
              </span>
              <span className="t-label absolute right-4 top-4 bg-white/85 px-2.5 py-1.5 text-ink backdrop-blur-sm">
                {t.beforeAfter.afterBadge}
              </span>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-px bg-white/90"
                style={{ left: `${position}%` }}
              >
                <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_2px_12px_rgba(8,13,20,0.28)]">
                  <svg viewBox="0 0 20 20" width="17" height="17" fill="none" className="text-ink">
                    <path
                      d="M7.5 5.5 3.5 10l4 4.5M12.5 5.5l4 4.5-4 4.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="square"
                    />
                  </svg>
                </span>
              </div>

              <label htmlFor={sliderId} className="sr-only">
                {t.beforeAfter.sliderLabel}
              </label>
              <input
                id={sliderId}
                type="range"
                min={0}
                max={100}
                step={1}
                value={position}
                onChange={(e) => setPosition(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-ew-resize appearance-none bg-transparent opacity-0"
              />
            </div>

            <figcaption className="mt-5 flex flex-wrap items-baseline justify-between gap-3 border-t border-rule pt-4">
              <span className="t-label text-muted">
                {published?.title || category.name}
              </span>
              <span className="t-label text-muted/60">{t.beforeAfter.dragHint}</span>
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}

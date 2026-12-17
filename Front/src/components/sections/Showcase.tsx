"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import { useReveal } from "@/lib/motion-hooks";
import { cx } from "@/lib/cx";
import type { Dictionary } from "@/content";

/**
 * Sticky service story — the page's second HIGH-motion beat.
 *
 * Images change by directional mask, never by crossfade: scrolling forward
 * wipes the new frame up from the bottom while the outgoing one clips away
 * upward, so the transition carries the direction of travel. Scrolling back
 * reverses it. A crossfade would read as a slideshow; this reads as movement.
 *
 * All five layers are mounted and lazy-loaded up front, so a change never
 * waits on a decode mid-scroll.
 *
 * Active index comes from ONE ScrollTrigger reading section progress rather
 * than five per-step triggers — fewer triggers to refresh, and the index can
 * never land between steps.
 */

const SLOTS = [
  IMAGES.svcGeneral,
  IMAGES.svcPostConstruction,
  IMAGES.svcFacade,
  IMAGES.svcMarble,
  IMAGES.svcFloors,
];

export function Showcase({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const layers = useRef<Array<HTMLDivElement | null>>([]);
  const copy = useRef<HTMLDivElement>(null);
  const previous = useRef(0);
  const [active, setActive] = useState(0);
  const total = t.showcase.items.length;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const trigger = ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            const index = Math.min(
              total - 1,
              Math.max(0, Math.floor(self.progress * total)),
            );
            setActive((current) => (current === index ? current : index));
          },
        });
        return () => trigger.kill();
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [total] },
  );

  /* Directional mask swap, run imperatively so the direction is exact. */
  useEffect(() => {
    const from = previous.current;
    previous.current = active;
    if (from === active) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const outgoing = layers.current[from];
    const incoming = layers.current[active];
    if (!incoming) return;

    const forward = active > from;

    if (reduce) {
      layers.current.forEach((layer, i) => {
        if (layer) gsap.set(layer, { clipPath: "inset(0% 0% 0% 0%)", opacity: i === active ? 1 : 0 });
      });
      return;
    }

    gsap.set(incoming, {
      clipPath: forward ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)",
      opacity: 1,
      zIndex: 2,
    });
    gsap.to(incoming, {
      clipPath: "inset(0% 0% 0% 0%)",
      duration: 0.8,
      ease: MOTION.ease.expo,
    });

    if (outgoing) {
      gsap.set(outgoing, { zIndex: 1 });
      gsap.to(outgoing, {
        clipPath: forward ? "inset(0% 0% 100% 0%)" : "inset(100% 0% 0% 0%)",
        duration: 0.8,
        ease: MOTION.ease.expo,
        onComplete: () => {
          gsap.set(outgoing, { opacity: 0, clipPath: "inset(0% 0% 0% 0%)" });
        },
      });
    }

    // Copy moves with the image, in the same direction.
    if (copy.current) {
      gsap.fromTo(
        copy.current,
        { y: forward ? 25 : -25, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, ease: MOTION.ease.expo },
      );
    }
  }, [active]);

  useReveal(root, { selector: "[data-showcase-card]", start: "top 84%", y: 26 });

  return (
    <section ref={root} className="bg-mist lg:h-[420svh]">
      {/* Desktop: sticky viewport holding both columns */}
      <div className="hidden lg:sticky lg:top-0 lg:flex lg:h-svh lg:items-center">
        <div className="shell w-full">
          <div className="grid grid-cols-12 items-center gap-x-[clamp(16px,2.2vw,32px)]">
            <div className="col-span-5">
              <p className="t-label flex items-center gap-3 text-muted">
                <span className="tnum">{t.showcase.index}</span>
                <span aria-hidden="true" className="opacity-40">/</span>
                <span>{t.showcase.label}</span>
              </p>

              <ol className="mt-10">
                {t.showcase.items.map((item, i) => (
                  <li key={item.num} className="py-1.5">
                    <span
                      className={cx(
                        "flex items-baseline gap-4 text-[clamp(1.75rem,3vw,2.75rem)]",
                        "font-medium leading-[1.15] tracking-[-0.038em]",
                        "transition-colors duration-500 [transition-timing-function:var(--ease-expo)]",
                        i === active ? "text-blue" : "text-ink/22",
                      )}
                    >
                      <span className="t-label tnum w-8 shrink-0 pt-2">{item.num}</span>
                      {item.title}
                    </span>
                  </li>
                ))}
              </ol>

              <div ref={copy} className="mt-10 min-h-[5.5rem] max-w-md border-t border-rule pt-6">
                <p className="t-body">{t.showcase.items[active]?.desc}</p>
              </div>
            </div>

            <div className="col-span-6 col-start-7">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[24px]">
                {SLOTS.map((slot, i) => (
                  <div
                    key={slot.id}
                    ref={(el) => {
                      layers.current[i] = el;
                    }}
                    className="absolute inset-0"
                    style={{ opacity: i === 0 ? 1 : 0, zIndex: i === 0 ? 2 : 1 }}
                  >
                    <Figure
                      slot={slot}
                      alt={t.alt[slot.id]}
                      pendingLabel={t.media.pending}
                      sizes="46vw"
                      className="h-full w-full"
                    />
                  </div>
                ))}

                <span className="absolute bottom-5 left-5 z-10 flex items-baseline gap-1.5 bg-ink/75 px-3 py-2 backdrop-blur-sm">
                  <span className="t-label tnum text-white">
                    {String(active + 1).padStart(2, "0")}
                  </span>
                  <span className="t-label text-white/45">
                    / {String(total).padStart(2, "0")}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: stacked stories, no pinning */}
      <div className="section-y lg:hidden">
        <div className="shell">
          <SectionHead
            index={t.showcase.index}
            label={t.showcase.label}
            lines={t.showcase.heading}
            lead={t.showcase.lead}
          />

          <div className="mt-14 space-y-16">
            {t.showcase.items.map((item, i) => (
              <article key={item.num} data-showcase-card>
                <Figure
                  slot={SLOTS[i]}
                  alt={t.alt[SLOTS[i].id]}
                  pendingLabel={t.media.pending}
                  sizes="100vw"
                  className="aspect-[4/3] w-full rounded-[20px]"
                />
                <span className="t-label tnum mt-6 block text-blue">{item.num}</span>
                <h3 className="t-h3 mt-3">{item.title}</h3>
                <p className="t-body mt-3">{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

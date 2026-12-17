"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { SectionHead } from "@/components/ui/SectionHead";
import { Figure, hasImage } from "@/components/media/Figure";
import { SERVICES } from "@/content/services";
import { cx } from "@/lib/cx";
import type { Dictionary } from "@/content";

/**
 * Service index — HIGH motion. The page's first peak, and its table of
 * contents.
 *
 * ── WHY A LIST AND NOT A CARD GRID ───────────────────────────────────────
 * Seven services in seven boxes forces every name to the same width and the
 * same weight, which is exactly the reading a visitor with a specific problem
 * does not want. They are scanning for one word, and a column of left-aligned
 * numbered rows is the fastest thing to scan ever designed. Each row is also a
 * real anchor, so this doubles as navigation for the eleven screens below.
 *
 * ── WHY THE ASSEMBLY LIVES HERE ──────────────────────────────────────────
 * The site's signature move is SEPARATE → REVEAL → ALIGN → FOCUS, and it has
 * to be stated once on this page. Giving it a section of its own would mean
 * listing the same seven names twice — once to watch them snap into place,
 * once to actually use them — which is the page repeating itself. So the rows
 * the reader navigates by ARE the rows that assemble: they arrive scattered,
 * at slight angles, and lock flush against the hairlines.
 *
 * One scrubbed timeline drives all seven. Seven independent triggers would let
 * the rows disagree about how far through the move the page is, and arriving
 * together is the entire effect.
 *
 * ── THE PREVIEW ──────────────────────────────────────────────────────────
 * Only mounts for services whose photograph actually exists. A row that
 * reveals an empty pending frame is worse than a row that reveals nothing, so
 * until the photography lands the interaction is the number turning blue and
 * the title stepping right.
 */
export function ServiceIndex({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const copy = t.servicesPage.index;

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      const build = (scatter: number, spin: number) => {
        const rows = gsap.utils.toArray<HTMLElement>("[data-index-row]", root.current!);
        if (!rows.length) return;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: "[data-index-list]",
            start: "top 90%",
            end: "top 30%",
            scrub: 0.7,
          },
        });

        rows.forEach((row, i) => {
          // Alternating sides with a falloff: the lower rows are nearly home
          // when the upper ones start moving, so the column resolves in a
          // wave rather than snapping shut all at once.
          const dir = i % 2 === 0 ? -1 : 1;
          const falloff = 1 - i / (rows.length + 2);
          tl.fromTo(
            row,
            {
              xPercent: dir * scatter * falloff,
              y: 34 * falloff,
              rotate: dir * spin * falloff,
              opacity: 0,
            },
            { xPercent: 0, y: 0, rotate: 0, opacity: 1, ease: "power2.out", duration: 1 },
            i * 0.075,
          );
        });

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
          gsap.set(rows, { clearProps: "all" });
        };
      };

      // Below `lg` the horizontal component is dropped entirely: a 30%
      // x-offset on a 390px viewport widens the document and reads as jitter.
      mm.add(MQ.desktop, () => build(26, 1.2));
      mm.add(MQ.belowDesktop, () => build(0, 0));

      return () => mm.revert();
    },
    { scope: root },
  );

  const preview = hovered !== null ? SERVICES[hovered] : null;
  // Until at least one photograph exists there is nothing to preview, and
  // reserving a third of the row for it leaves a dead column beside the list.
  const canPreview = SERVICES.some((s) => hasImage(s.image));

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

        <div className="relative mt-14 md:mt-20">
          {/*
            One preview frame for the whole list rather than one per row: it
            is `position: sticky` inside the list's own height, so it tracks
            the reader without a single scroll listener, and it is hidden from
            assistive tech because every word in it is already in the row.
          */}
          {preview && hasImage(preview.image) && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 hidden h-full w-[34%] max-w-[420px] xl:block"
            >
              <div className="sticky top-[22vh]">
                <Figure
                  key={preview.key}
                  slot={preview.image}
                  alt=""
                  pendingLabel={t.media.pending}
                  sizes="420px"
                  className="aspect-[4/3] w-full rounded-[20px] [animation:services-preview_420ms_var(--ease-expo)_both]"
                />
              </div>
            </div>
          )}

          <nav aria-label={copy.navLabel}>
            <ul data-index-list className={canPreview ? "xl:w-[62%]" : undefined}>
              {SERVICES.map((service, i) => {
                const s = t.servicesPage.services[service.key];
                const active = hovered === i;
                return (
                  <li key={service.key} data-index-row>
                    <a
                      href={`#${service.anchor}`}
                      onPointerEnter={() => setHovered(i)}
                      onPointerLeave={() => setHovered((v) => (v === i ? null : v))}
                      onFocus={() => setHovered(i)}
                      onBlur={() => setHovered((v) => (v === i ? null : v))}
                      className={cx(
                        "group flex items-baseline gap-5 border-t border-rule py-6 md:gap-8 md:py-8",
                        "transition-colors duration-300 [transition-timing-function:var(--ease-expo)]",
                        "last:border-b",
                      )}
                    >
                      <span
                        className={cx(
                          "t-label tnum shrink-0 transition-colors duration-300",
                          active ? "text-blue" : "text-muted",
                        )}
                      >
                        {service.number}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span
                          className={cx(
                            "t-h3 block transition-transform duration-500",
                            "[transition-timing-function:var(--ease-expo)]",
                            active ? "translate-x-2 text-ink" : "text-ink",
                          )}
                        >
                          {s.title}
                        </span>
                        <span
                          className={cx(
                            "t-body mt-2 block max-w-xl transition-transform duration-500",
                            "[transition-timing-function:var(--ease-expo)]",
                            active && "translate-x-2",
                          )}
                        >
                          {s.summary}
                        </span>
                      </span>

                      <svg
                        viewBox="0 0 16 16"
                        width="17"
                        height="17"
                        aria-hidden="true"
                        className={cx(
                          "mt-1 shrink-0 self-center transition-[opacity,transform] duration-400",
                          "[transition-timing-function:var(--ease-expo)]",
                          active ? "translate-x-0 text-blue opacity-100" : "-translate-x-2 opacity-0",
                        )}
                      >
                        <path
                          d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="square"
                        />
                      </svg>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>
    </section>
  );
}

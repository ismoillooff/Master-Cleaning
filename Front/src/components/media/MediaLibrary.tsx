"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { gsap, MOTION } from "@/lib/motion";
import { useScrollAssembly, useImageReveal } from "@/lib/motion-hooks";
import { MediaTile } from "@/components/media/MediaTile";
import { MediaLightbox } from "@/components/media/MediaLightbox";
import {
  planMediaRows,
  slotSizes,
  COL_START_CLASS,
  MOBILE_ASPECT,
  ROW_HEIGHT_CLASS,
  SPAN_CLASS,
  type PlannedRow,
} from "@/components/media/media-layout";
import { cx } from "@/lib/cx";
import type { MediaView } from "@/lib/public/video-view";

/**
 * The interactive half of the video library.
 *
 * Everything above it — resolving links, fetching Instagram posters, choosing
 * the language — happened on the server. What arrives here is a finished list
 * of view models, so this component's whole job is the three things that
 * genuinely need a browser: filtering, assembling on scroll, and opening one
 * player at a time.
 *
 * ── WHY THE FILTER FADES BEFORE IT SWAPS ─────────────────────────────────
 * Changing category changes how many clips there are, which changes the row
 * plan, which changes the section's height. Swapping first and animating
 * afterwards would show that reflow happening. Fading to zero first means the
 * layout changes while nothing is visible, and the new arrangement arrives
 * already correct — which is also why no FLIP/layout-animation machinery is
 * needed to keep it stable.
 */

export type MediaLabels = {
  all: string;
  filterLabel: string;
  /** Carries `{title}`, e.g. "{title} videosini ko'rish". */
  playTemplate: string;
  playFallback: string;
  close: string;
  unavailable: string;
  watchOnYoutube: string;
  watchOnInstagram: string;
  dialogLabel: string;
};

/** Below this a filter bar is chrome for its own sake — §"do not show filters
 *  if there are only 3 videos". */
const MIN_ITEMS_FOR_FILTERS = 4;

export function MediaLibrary({
  views,
  services,
  labels,
}: {
  views: MediaView[];
  /** Services actually present, already in the admin's order and language. */
  services: { slug: string; label: string }[];
  labels: MediaLabels;
}) {
  const [active, setActive] = useState<string>("all");
  const [open, setOpen] = useState<MediaView | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const showFilters =
    views.length >= MIN_ITEMS_FOR_FILTERS && services.length > 1;

  const rows = useMemo(() => {
    const shown = active === "all" ? views : views.filter((v) => v.service === active);
    return planMediaRows(shown);
  }, [views, active]);

  /* The incoming half of the category change. The outgoing half runs in
     `changeCategory` below and only calls `setActive` once it has finished. */
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const el = grid.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(el, { clearProps: "all" });
      return;
    }
    gsap.fromTo(
      el,
      { opacity: 0, scale: 0.98 },
      { opacity: 1, scale: 1, duration: 0.5, ease: MOTION.ease.expo, clearProps: "transform" },
    );
  }, [active]);

  const changeCategory = (next: string) => {
    if (next === active) return;
    const el = grid.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActive(next);
      return;
    }
    gsap.to(el, {
      opacity: 0,
      scale: 0.98,
      duration: 0.2,
      ease: MOTION.ease.in,
      onComplete: () => setActive(next),
    });
  };

  return (
    <>
      {showFilters && (
        <div
          role="tablist"
          aria-label={labels.filterLabel}
          className="mt-10 flex flex-wrap items-center gap-x-1 gap-y-2 md:mt-12"
        >
          <FilterPill
            selected={active === "all"}
            onSelect={() => changeCategory("all")}
          >
            {labels.all}
          </FilterPill>
          {services.map((s) => (
            <FilterPill
              key={s.slug}
              selected={active === s.slug}
              onSelect={() => changeCategory(s.slug)}
            >
              {s.label}
            </FilterPill>
          ))}
        </div>
      )}

      <div ref={grid} className="mt-8 flex flex-col gap-4 md:mt-12 md:gap-5 lg:gap-6">
        {rows.map((row, i) => (
          <MediaRow
            // Keyed by content, not position: after a filter change row 2 is a
            // different row, and reusing its DOM would hand the new tiles the
            // old ones' half-finished reveal transforms.
            key={row.slots.map((s) => s.view.id).join("|")}
            row={row}
            rowIndex={i}
            labels={labels}
            onOpen={setOpen}
          />
        ))}
      </div>

      {open && (
        <MediaLightbox
          view={open}
          labels={{
            close: labels.close,
            unavailable: labels.unavailable,
            watchOn:
              open.platform === "youtube"
                ? labels.watchOnYoutube
                : labels.watchOnInstagram,
            dialogLabel: labels.dialogLabel,
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/**
 * One row, and its own entrance.
 *
 * The assembly is scoped to the row rather than to the whole gallery so a
 * clip in the fourth row moves when the fourth row is reached — a single
 * section-wide trigger would play the entire choreography while most of it
 * was still below the fold, and the visitor would scroll down to find
 * everything already settled.
 */
function MediaRow({
  row,
  rowIndex,
  labels,
  onOpen,
}: {
  row: PlannedRow;
  rowIndex: number;
  labels: MediaLabels;
  onOpen: (view: MediaView) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollAssembly(ref, { start: "top 88%", stagger: MOTION.stagger.cards });
  useImageReveal(ref, { start: "top 88%" });

  return (
    <div
      ref={ref}
      className={cx(
        "grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12 lg:gap-6",
        ROW_HEIGHT_CLASS[row.height],
      )}
    >
      {row.slots.map((slot, i) => {
        const { view } = slot;
        const title = view.title ?? view.serviceLabel;
        return (
          <div
            key={view.id}
            className={cx(
              "min-w-0 lg:h-full",
              SPAN_CLASS[slot.span],
              slot.start ? COL_START_CLASS[slot.start] : undefined,
            )}
          >
            <MediaTile
              view={view}
              categoryLabel={view.serviceLabel}
              playLabel={
                view.title
                  ? labels.playTemplate.replace("{title}", title)
                  : labels.playFallback
              }
              sizes={slotSizes(slot.span)}
              onOpen={onOpen}
              // Alternating travel, and the wider slot always leads: the eye
              // is drawn to the biggest frame first, then to what joins it.
              assemble={i === 0 ? "up" : i % 2 === 1 ? "right" : "left"}
              reveal={rowIndex % 2 === 0 ? "up" : i % 2 === 1 ? "right" : "left"}
              index={i}
              className={cx(
                "h-full",
                // The aspect box only exists below `lg`; from there the row's
                // own height governs and the tile simply fills it.
                MOBILE_ASPECT[view.aspect],
                "lg:aspect-auto",
              )}
            />
          </div>
        );
      })}
    </div>
  );
}

function FilterPill({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cx(
        "rounded-full px-4 py-2 text-[0.9375rem] tracking-[-0.01em] transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
        selected
          ? "bg-blue text-white"
          : "bg-transparent text-muted hover:bg-surface hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

"use client";

import { MediaPoster } from "@/components/media/MediaPoster";
import { cx } from "@/lib/cx";
import type { MediaView } from "@/lib/public/video-view";

/**
 * One clip, as a Clean Master object.
 *
 * ── THE POINT OF THIS COMPONENT ──────────────────────────────────────────
 * A gallery of YouTube and Instagram widgets looks like a page that borrowed
 * its content. A gallery of photographs with a small platform note looks like
 * a portfolio that happens to be hosted socially. The difference is entirely
 * here: until the visitor clicks, there is no platform chrome on screen at
 * all — no player skin, no Instagram header, no red button. Just the frame,
 * the work, and one play control that belongs to this site.
 *
 * ── WHY IT IS A BUTTON ───────────────────────────────────────────────────
 * Because it does something rather than goes somewhere. A clickable `div`
 * would need a tabindex, a role, and hand-written Enter/Space handling to
 * reach the same place a `<button>` starts from; and screen readers would be
 * told it is a picture of a video rather than a control that plays one.
 */

/** Depth for the type at the bottom, and nowhere else. */
const SCRIM =
  "bg-[linear-gradient(to_top,rgba(4,9,16,0.78)_0%,rgba(4,9,16,0.36)_26%,rgba(4,9,16,0)_58%)]";

export function MediaTile({
  view,
  categoryLabel,
  playLabel,
  className,
  /** Sizing hint for the poster; the grid knows the real box, this does not. */
  sizes,
  onOpen,
  assemble,
  reveal,
  index,
}: {
  view: MediaView;
  categoryLabel: string;
  /** Already interpolated, e.g. "Fasad cleaning videosini ko'rish". */
  playLabel: string;
  className?: string;
  sizes?: string;
  onOpen: (view: MediaView) => void;
  /** Which way this tile travels in as the section assembles. */
  assemble?: "left" | "right" | "up";
  /** Which edge the poster is wiped in from. */
  reveal?: "left" | "right" | "up";
  index?: number;
}) {
  const platformLabel = view.platform === "youtube" ? "YouTube" : "Instagram";

  return (
    <button
      type="button"
      onClick={() => onOpen(view)}
      aria-label={playLabel}
      data-assemble={assemble ?? "up"}
      data-assemble-i={index}
      data-assemble-d={assemble === "up" ? 70 : 110}
      className={cx(
        "group relative block w-full overflow-hidden rounded-[22px] bg-ink text-left",
        // The focus ring has to clear the tile's own rounding, or it draws a
        // rectangle over a rounded corner on every keyboard tab.
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
        className,
      )}
    >
      {/* Two nested layers on purpose: the outer one is wiped in by the
          section's image-reveal, the inner one carries the hover scale. One
          element doing both would mean the hover transform fighting the
          reveal's clip-path on the same node. */}
      <span
        data-image-reveal={reveal ?? "up"}
        className="absolute inset-0 block overflow-hidden"
      >
        <span
          data-image-reveal-inner
          className={cx(
            "absolute inset-0 block",
            "motion-safe:transition-transform motion-safe:duration-[400ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]",
            "motion-safe:group-hover:scale-[1.035]",
          )}
        >
          {/* No `slot`: a video's poster is an admin-managed file or the
              platform's own still, never one of the build-time image slots. */}
          <MediaPoster
            remoteSrc={view.posterRemote}
            alt={view.title ?? platformLabel}
            sizes={sizes}
          />
        </span>
      </span>

      <span
        aria-hidden="true"
        className={cx(
          "absolute inset-0 block opacity-90 transition-opacity duration-300 group-hover:opacity-100",
          SCRIM,
        )}
      />

      {/*
        The foreground is one flex column, not three absolutely-placed pieces.

        That is a correctness decision, not a tidiness one. With the play
        control centred in the TILE and the caption anchored to its bottom, the
        two are positioned independently — so on the shortest tile in the
        layout (a landscape frame on a 390px screen, about 260px tall) a title
        that wraps to a second line grows upward into the control. Centring the
        control in the space that is LEFT once the badge and the caption have
        taken theirs makes the collision structurally impossible instead of
        merely unlikely at the sizes that happened to be measured.
      */}
      <span className="absolute inset-0 z-10 flex flex-col p-4 md:p-5">
        {/* Platform + category, quiet and small — the note, not the headline. */}
        <span className="t-label flex items-center gap-2 text-white/70">
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-full bg-blue"
          />
          {platformLabel}
          {categoryLabel && (
            <>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              {categoryLabel}
            </>
          )}
        </span>

        <span className="flex flex-1 items-center justify-center py-3">
          <span
            className={cx(
              "flex items-center justify-center rounded-full",
              "h-14 w-14 md:h-16 md:w-16",
              "bg-white/92 text-ink backdrop-blur-[2px]",
              "transition-[transform,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
              "group-hover:bg-blue group-hover:text-white",
              "motion-safe:group-hover:scale-[1.05]",
            )}
          >
            {/* A neutral triangle. Deliberately not a red rounded rectangle:
                that is YouTube's trademark, and imitating it would misrepresent
                whose player this is before one has even loaded. */}
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              <path d="M6.5 4.2 16 10l-9.5 5.8V4.2Z" fill="currentColor" />
            </svg>
          </span>
        </span>

        <span className="block">
          {view.title && (
            <span
              className={cx(
                "line-clamp-2 block text-[1.0625rem] font-medium leading-[1.25] tracking-[-0.02em] text-white md:text-[1.1875rem]",
                "motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5",
              )}
            >
              {view.title}
            </span>
          )}
          {view.description && (
            <span className="mt-1.5 line-clamp-1 block text-[0.875rem] leading-[1.45] text-white/65 md:line-clamp-2 md:text-[0.9375rem]">
              {view.description}
            </span>
          )}
          {/* The service this clip is evidence of — the one piece of context
              the admin actually records about a video. The project name and
              location the static version showed are not fields on the video
              form, and inventing them here would be a caption nobody wrote. */}
          {view.serviceLabel && (
            <span className="t-label mt-2.5 hidden text-white/45 md:block">
              {view.serviceLabel}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

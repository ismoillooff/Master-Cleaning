"use client";

import Image from "next/image";
import { useState } from "react";
import { resolveImage } from "@/content/images.generated";
import type { ImageSlot } from "@/content/images";
import { cx } from "@/lib/cx";

/**
 * The still frame a media tile shows before anything is played.
 *
 * This component is the whole reason the gallery is fast: a tile is an image
 * and a button until the visitor asks for a video, so ten clips cost ten
 * pictures rather than ten embedded players.
 *
 * ── PRIORITY, AND WHY IT IS IN THIS ORDER ────────────────────────────────
 *   1. A Clean Master frame from the photography manifest. Art-directed, our
 *      crop, our colour — the gallery reads as the company's work.
 *   2. The platform's own thumbnail. Correct, but it is whatever the platform
 *      auto-selected, which is why it is second and not first.
 *   3. A plain dark field. Not a broken-image icon and not a stock graphic:
 *      the tile still carries its title, badge and play control, so it stays
 *      a usable, legible object rather than a hole in the grid.
 *
 * ── WHY next/image IS USED FOR ONE SOURCE AND NOT THE OTHER ──────────────
 * Manifest frames are our files at known sizes: next/image gives them AVIF,
 * responsive widths and a reserved box, so they go through it.
 *
 * Platform thumbnails do not. A YouTube still is already CDN-optimised and,
 * more importantly, an Instagram thumbnail URL is signed and expires — baking
 * one into the image optimiser's cache stores a URL that will 404 long before
 * the cache entry does. They render as plain lazy `<img>`, which is also what
 * makes the `maxresdefault` → `hqdefault` retry below possible at all.
 */

/** YouTube publishes this for every upload; `maxresdefault` only for some. */
const ytFallback = (src: string) => src.replace("/maxresdefault.jpg", "/hqdefault.jpg");

export function MediaPoster({
  slot,
  remoteSrc,
  alt,
  sizes = "(max-width: 1024px) 100vw, 50vw",
  className,
}: {
  /** Clean Master's own frame, if the entry names one. */
  slot?: ImageSlot;
  /** YouTube still or Instagram oEmbed thumbnail. */
  remoteSrc?: string | null;
  alt: string;
  sizes?: string;
  className?: string;
}) {
  const local = slot ? resolveImage(slot.id) : null;
  const [src, setSrc] = useState(remoteSrc ?? null);
  const [failed, setFailed] = useState(false);

  if (local) {
    return (
      <Image
        src={local}
        alt={alt}
        fill
        sizes={sizes}
        className={cx("object-cover", className)}
      />
    );
  }

  if (src && !failed) {
    return (
      /* Signed, expiring third-party URLs must not enter the image optimiser
         — see the note at the top of this file. */
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => {
          const next = ytFallback(src);
          // One retry, and only when there is actually a different URL to try.
          if (next !== src) setSrc(next);
          else setFailed(true);
        }}
        className={cx("absolute inset-0 h-full w-full object-cover", className)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 bg-ink"
    >
      {/* The brand circle, cropped by the tile exactly as it is everywhere
          else on the site — a quiet field rather than a placeholder graphic
          announcing that something is missing. */}
      <span className="absolute -bottom-1/3 -right-1/4 block aspect-square w-2/3 rounded-full bg-white/[0.04]" />
    </span>
  );
}

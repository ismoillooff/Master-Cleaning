import Image from "next/image";
import { resolveImage } from "@/content/images.generated";
import type { ImageSlot } from "@/content/images";
import { cx } from "@/lib/cx";

/**
 * The single way photography enters this site.
 *
 * When the declared file exists in /public/images it renders next/image with
 * the intrinsic size from the manifest — so the box is reserved before the
 * bytes arrive and the layout never shifts.
 *
 * When it does not, it renders an explicitly-labelled pending frame. That is
 * deliberate: an invented illustration standing in for a photograph of real
 * work would be a fabricated trust signal, and a broken box would be worse.
 * The frame carries the exact file name the slot expects, so whoever supplies
 * the photography knows where each one goes.
 *
 * No hooks — usable from both server and client components.
 */
export function Figure({
  slot,
  cms,
  alt,
  className,
  imageClassName,
  sizes = "100vw",
  priority,
  pendingLabel,
  tone = "light",
}: {
  slot: ImageSlot;
  /**
   * An admin-uploaded image, which beats the build-time slot when present.
   *
   * This is what makes "change the service photo in the panel" work without
   * touching the repository. The slot stays as the fallback so a section
   * whose Django record has no image yet still shows the designed frame
   * rather than an empty box.
   */
  cms?: { url: string; width: number; height: number; alt: string; position: string } | null;
  alt: string;
  /** Sizing/rounding lives on the wrapper; it must establish the aspect box. */
  className?: string;
  imageClassName?: string;
  sizes?: string;
  priority?: boolean;
  pendingLabel?: string;
  /**
   * Which surface the PENDING frame sits on. Only the placeholder cares: a
   * real photograph looks like itself anywhere, but the light placeholder
   * dropped into a dark section is a pale rectangle glaring out of it — which
   * reads as a broken image rather than as work in progress. Once the file
   * lands this prop stops having any effect at all.
   */
  tone?: "light" | "dark";
}) {
  if (cms?.url) {
    return (
      <div className={cx("relative overflow-hidden bg-surface", className)}>
        {/* `unoptimized`: the file is served by Django on another origin and
            already sized by the upload pipeline. Routing it through the Next
            optimiser would need that host in `images.remotePatterns` and would
            re-encode a file the backend has already processed. */}
        <Image
          src={cms.url}
          alt={cms.alt || alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          style={{ objectPosition: cms.position }}
          className={cx("object-cover", imageClassName)}
        />
      </div>
    );
  }

  const src = resolveImage(slot.id);

  if (!src) {
    const dark = tone === "dark";
    return (
      <div
        className={cx(
          "relative overflow-hidden",
          dark ? "bg-white/[0.04]" : "bg-surface",
          className,
        )}
        role="img"
        aria-label={alt}
      >
        {/* Deliberately plain. Any graphic here would be cropped differently
            by every frame on the page and would read as a broken decoration
            rather than a placeholder. */}
        <span
          aria-hidden="true"
          className={cx(
            "pointer-events-none absolute inset-0 border",
            dark ? "border-rule-invert" : "border-rule",
          )}
        />
        {/* Centred, so the label survives however this frame is cropped —
            including the hero, which shows only a narrow band of it. */}
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <span className={cx("t-label", dark ? "text-white/55" : "text-muted/70")}>
            {pendingLabel ?? "Foto tayyorlanmoqda"}
          </span>
          <span className={cx("t-label", dark ? "text-white/35" : "text-muted/45")}>
            {slot.file} · {slot.width}×{slot.height}
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className={cx("relative overflow-hidden bg-surface", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority ?? slot.priority}
        className={cx("object-cover", imageClassName)}
      />
    </div>
  );
}

/** True when every slot a section needs has a real file behind it. */
export function hasImage(slot: ImageSlot): boolean {
  return resolveImage(slot.id) !== null;
}

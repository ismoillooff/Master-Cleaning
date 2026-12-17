"use client";

import { useEffect, useRef } from "react";
import { registerFrameCanvas } from "@/lib/hero-frames";
import { cx } from "@/lib/cx";

/**
 * A headline line whose letterforms are filled with the hero footage.
 *
 * HOW THE TYPE IS CUT OUT
 * There is no `background-clip: text` here, because that cannot take a live
 * canvas as its paint source. Instead the line is a `screen` blend over the
 * footage: `screen` leaves white untouched and lets black through, so a pure
 * white block with pure black type prints as page-white everywhere except
 * inside the glyphs, where the video shows. The page background is #ffffff,
 * so the white it prints is the page — the effect is invisible where the
 * letters are not.
 *
 * WHICH LINES GET IT, AND WHY NOT THE BLUE ONES
 * The ink lines carry the fill; the brand-blue lines stay flat blue. Filling
 * the blue ones was tried and looked worse: the warm brick desaturates #087af5
 * into a muddy slate and the texture reads as dirt inside the counters. The
 * one colour this company owns is worth more than the effect. On neutral type
 * the same footage reads as intended — dark, tactile, editorial.
 *
 * A tint sits between the footage and the glyphs so the letters keep ink
 * weight and contrast rather than drifting to mid-beige.
 *
 * WHAT IT COSTS
 * Nothing extra to decode: `hero-frames` hands over frames the hero video was
 * already presenting, and the canvas is a few hundred pixels wide. If the
 * video never plays, the canvas keeps the poster and the line simply looks
 * like textured blue type.
 *
 * The text remains real text — selectable, translatable, and read aloud in
 * order. The canvas and tint are `aria-hidden` decoration.
 */
export function FilledLine({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;

    // Deliberately modest: this is a texture behind glyphs, not a picture.
    // Anything larger costs fill rate for detail nobody can resolve inside a
    // letter stem.
    el.width = 480;
    el.height = 120;

    // CSS hides this below `lg`, but a hidden canvas still counts as a
    // listener and would keep the video's frame loop pumping for something
    // nobody can see. Register only while the effect is actually on screen,
    // and follow the breakpoint if the window is resized across it.
    const wide = window.matchMedia("(min-width: 1024px)");
    let unregister: (() => void) | undefined;

    const sync = () => {
      if (wide.matches && !unregister) unregister = registerFrameCanvas(el);
      else if (!wide.matches && unregister) {
        unregister();
        unregister = undefined;
      }
    };

    sync();
    wide.addEventListener("change", sync);

    return () => {
      wide.removeEventListener("change", sync);
      unregister?.();
    };
  }, []);

  return (
    // `inline-block`, not `block`: the white it prints is what knocks the type
    // out of the footage, and a full-width block would paint over the media's
    // dissolve to the right of the text — a faint pale rectangle across the
    // very gradient the hero depends on. Hugging the glyphs keeps the white
    // inside the area the letters already occupy.
    <span className={cx("relative isolate inline-block align-top", className)}>
      {/*
        Below `lg` the whole effect switches off in CSS rather than being
        swapped for a second copy of the words. Rendering the line twice and
        hiding one with `lg:hidden` would put every headline in the document
        twice — screen readers announce "Mukammal Mukammal tozalik. tozalik."
        and search engines index the duplication.
      */}
      {/*
        Canvas and tint together, in one layer that can be switched off.

        THE FILL IS A RESTING STATE — see `[data-hero-fill]` in globals.css.
        Chromium cannot composite this stack cleanly while it is in motion: a
        `<canvas>` under a `mix-blend-screen` knock-out leaks a one-pixel dark
        seam along the top and bottom of the block for as long as the layer is
        being animated, and only then. Every static offset — integer,
        fractional, promoted, contained — renders perfectly; freezing the
        timeline mid-flight and re-applying the identical transform makes the
        seam vanish. It is a rasterisation artifact of the moving layer, not
        of any style on it, and `contain`, `will-change`, `translateZ` and
        insetting the layers each fail to remove it.

        So the fill is not painted while the type is travelling. Nothing is
        lost: at 96px moving several hundred pixels a second, texture inside a
        letterform is not resolvable — and the headline arriving as flat ink
        and then resolving into footage as it locks is the site's own
        SEPARATE → MOVE → ALIGN → LOCK grammar, with the fill on LOCK.
      */}
      <span
        data-hero-fill
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
      >
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        <span className="absolute inset-0 bg-ink/[0.72]" />
      </span>
      {/* Pure #fff over pure #000: the only pair that screens cleanly. */}
      <span className="relative block lg:bg-white lg:text-black lg:mix-blend-screen">
        {children}
      </span>
    </span>
  );
}

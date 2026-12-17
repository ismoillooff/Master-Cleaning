"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";
import { cx } from "@/lib/cx";

/**
 * A headline line that turns over: one word rolls up and out of the line's
 * mask while the next rolls in from below, character by character.
 *
 * ── WHY A GRID AND NOT AN ABSOLUTE OVERLAY ───────────────────────────────
 * Both words have to exist at once for the two halves of a turn to overlap,
 * and the line they live in is clipped on all four sides (`.line-mask` is
 * `overflow: hidden`). Absolutely positioning the outgoing word would let a
 * longer word spill past the container's width and get sliced vertically at
 * the exact moment it is most visible.
 *
 * Every word is therefore a grid item in the SAME cell (`1 / 1`). The track
 * sizes itself to the widest of them, so the box is never narrower than the
 * word inside it — at any font size, in any language, before or after the
 * webfont lands. Nothing is measured in JavaScript and nothing can race the
 * font load.
 *
 * ── WHAT ACTUALLY MOVES ──────────────────────────────────────────────────
 * Only `transform` on the characters, plus `opacity`/`visibility` on the two
 * word layers at the ends of a turn. The clip is the line's existing mask, so
 * this component adds no `overflow` container of its own and cannot introduce
 * a second, mismatched clipping edge.
 *
 * ── WHEN IT HOLDS STILL ──────────────────────────────────────────────────
 * A word turning over where nobody can read it is worse than no rotation at
 * all, so a turn is only started when the line is on screen, the tab is in
 * front, and the optional `shouldRun` veto agrees. Those are polled between
 * turns — once every few seconds — never per frame.
 *
 * ── WITHOUT JAVASCRIPT, OR WITH REDUCED MOTION ───────────────────────────
 * `words[0]` is rendered as ordinary text and every other word ships hidden
 * from the server. The rotation is built inside a `prefers-reduced-motion:
 * no-preference` match, so a reduced-motion visitor keeps the authored line
 * exactly as it is written in the dictionary — a static headline, not a
 * headline that flickers once and stops.
 */

/** Per-character offset. Small enough that the word still reads as one word. */
const CHAR_STAGGER = 0.026;

/**
 * Entry travel, in % of a character's own height. Past 100 so that at the
 * start of its run a glyph is clear of the mask's 0.08em of bleed (see
 * `.line-mask`) rather than resting a sliver of itself on the edge.
 *
 * Coming UP from below is free: what is under this line is the gap before the
 * subtitle, and the mask cuts the word off long before it reaches it. So the
 * entry is the site's own signature — a crisp, full-strength reveal out of a
 * mask edge, exactly like the hero's opening lines.
 */
const IN_TRAVEL = 118;
const IN_DUR = 0.9;

/**
 * Leaving is the opposite case, and the reason this component fades at all.
 *
 * `.t-display` is set at `line-height: 0.94`, so consecutive headline lines
 * very nearly touch: the top of this line's mask is about four pixels from
 * the bottom of the line above it. A word travelling up therefore spends the
 * end of its exit flush against "Professional" with no leading between them —
 * correctly clipped, and still reading as two lines crashing into each other.
 *
 * So the exit dissolves as it lifts, and lifts less far. The fade is linear
 * and the travel only mildly eased, which puts the movement where the word is
 * still opaque enough to see it move, and puts the crowded last third of the
 * journey below 20% opacity where nothing collides.
 */
const OUT_TRAVEL = 78;
const OUT_DUR = 0.42;
const FADE_AT = 0.06;
const FADE_DUR = 0.34;

/** How long after the outgoing word starts leaving the incoming one arrives.
 *  The overlap is what makes the pair read as one movement, not two. */
const HANDOVER = 0.22;
/** Re-ask interval while a turn is vetoed. */
const RETRY = 0.6;

type RotatingLineProps = {
  /** Index 0 is the authored word — the only one a static visitor sees. */
  words: readonly string[];
  className?: string;
  /** Seconds a word is held once it has fully arrived. */
  hold?: number;
  /** Wait before the first turn. Long enough for the entrance to finish and
   *  for the headline to be read once as it was authored. */
  initialDelay?: number;
  /** Optional veto, polled between turns. Lets an owner pause the rotation
   *  while its copy is animating away for reasons this component cannot see. */
  shouldRun?: () => boolean;
};

export function RotatingLine({
  words,
  className,
  hold = 3.2,
  initialDelay = 3.4,
  shouldRun,
}: RotatingLineProps) {
  const host = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const el = host.current;
      if (!el) return;

      // Queried off the ref rather than by selector text: `gsap.utils.toArray`
      // is not scoped by the surrounding context, and two rotators on one page
      // would otherwise animate each other's characters.
      const layers = Array.from(
        el.querySelectorAll<HTMLElement>("[data-rot-word]"),
      );
      if (layers.length < 2) return;
      const chars = layers.map((layer) =>
        Array.from(layer.querySelectorAll<HTMLElement>("[data-rot-char]")),
      );

      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        let index = 0;
        let onScreen = true;
        let disposed = false;
        let pending: gsap.core.Tween | null = null;

        const io = new IntersectionObserver(
          ([entry]) => {
            onScreen = entry.isIntersecting;
          },
          { threshold: 0 },
        );
        io.observe(el);

        const queue = (wait: number) => {
          if (disposed) return;
          pending = gsap.delayedCall(wait, attempt);
        };

        const attempt = () => {
          // `document.hidden` is belt and braces: GSAP's ticker is driven by
          // rAF, which a background tab stops anyway. It matters for the
          // hand-back — the first frame after the tab returns must not fire a
          // turn the reader never saw start.
          if (!onScreen || document.hidden || shouldRun?.() === false) {
            queue(RETRY);
            return;
          }
          rotate();
        };

        const rotate = () => {
          const from = index;
          const to = (index + 1) % layers.length;
          index = to;

          // Parked and made visible SYNCHRONOUSLY, before the swap below.
          //
          // A `.set()` inside a timeline does not render at the moment the
          // timeline is built — it renders when the playhead reaches it, on
          // the next tick. Exposing the incoming word to assistive technology
          // first would therefore leave one frame in which the exposed layer
          // is still `visibility: hidden` and the visible one is aria-hidden:
          // for that frame the headline computes a name with no closing word
          // at all. Ordering it this way keeps the invariant that exactly one
          // layer is both visible and exposed at every instant.
          gsap.set(chars[to], { yPercent: IN_TRAVEL });
          gsap.set(layers[to], { autoAlpha: 1 });

          // GSAP does not touch attributes; this is the only place they change.
          layers[from].setAttribute("aria-hidden", "true");
          layers[to].removeAttribute("aria-hidden");

          // The last character leaves last, so the layer may only be taken out
          // of the hit-testing and selection tree after the whole cascade has
          // cleared the mask — not at `OUT_DUR`.
          const cleared = OUT_DUR + (chars[from].length - 1) * CHAR_STAGGER;

          // Not held onto: the surrounding matchMedia context owns every tween
          // created in here, and reverting that context is what hands the
          // inline styles back to exactly what React rendered.
          gsap
            .timeline({ onComplete: () => queue(hold) })
            // `power1.in` rather than the token's `power2.in`: a steeper curve
            // parks nearly all of the movement in the last few frames, which
            // here are the frames the word has already faded out of.
            .to(
              chars[from],
              {
                yPercent: -OUT_TRAVEL,
                duration: OUT_DUR,
                ease: "power1.in",
                stagger: CHAR_STAGGER,
              },
              0,
            )
            // On the layer, not per character: the dissolve is the word
            // leaving, and staggering it as well would read as the letters
            // burning out one by one.
            .to(layers[from], { opacity: 0, duration: FADE_DUR, ease: "none" }, FADE_AT)
            .to(
              chars[to],
              {
                yPercent: 0,
                duration: IN_DUR,
                ease: MOTION.ease.expo,
                stagger: CHAR_STAGGER,
              },
              HANDOVER,
            )
            .set(layers[from], { autoAlpha: 0 }, cleared)
            // Parked back at rest so this layer is ready to be the incoming
            // one on the next lap without a visible jump.
            .set(chars[from], { yPercent: 0 }, cleared);
        };

        queue(initialDelay);

        return () => {
          disposed = true;
          io.disconnect();
          pending?.kill();
          // Inline styles are deliberately left to the context's own revert,
          // which restores the exact values React rendered. Attributes are
          // not part of that, so they are handed back by hand.
          layers.forEach((layer, i) => {
            if (i === 0) layer.removeAttribute("aria-hidden");
            else layer.setAttribute("aria-hidden", "true");
          });
        };
      });

      return () => mm.revert();
    },
    { scope: host, dependencies: [words, hold, initialDelay] },
  );

  return (
    <span ref={host} className={cx("grid", className)}>
      {words.map((word, wi) => (
        <span
          key={`${word}-${wi}`}
          data-rot-word
          // Server-rendered hidden rather than hidden on mount: an inactive
          // word that paints for one frame is a visible stack of headlines.
          style={wi === 0 ? undefined : { opacity: 0, visibility: "hidden" }}
          aria-hidden={wi === 0 ? undefined : true}
          className="col-start-1 row-start-1"
        >
          {/*
            The word, once, for assistive technology, and the reason the split
            below is hidden from it.

            Accessible-name computation walks the rendered boxes, and each
            character here is its own `inline-block`. So the letters come back
            separated: a screen reader announces the h1 as "Professional n a z
            o r a t ." That is not a detail of one engine, it is what splitting
            a word into blocks means. The name therefore comes from this one
            intact copy, and the moving parts declare themselves decoration.

            `select-none` so that copying the headline yields the word once,
            not twice.
          */}
          <span className="sr-only select-none">{word}</span>
          <span aria-hidden="true">
            {Array.from(word).map((char, ci) => (
              <span key={ci} data-rot-char className="inline-block">
                {/* A plain space would collapse between two inline-blocks and
                    close up the gap in a two-word phrase. */}
                {char === " " ? "\u00A0" : char}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

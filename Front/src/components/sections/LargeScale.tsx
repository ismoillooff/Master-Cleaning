"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { Figure } from "@/components/media/Figure";
import { IMAGES } from "@/content/images";
import type { Dictionary } from "@/content";

/**
 * Large-scale capability — MEDIUM motion, between two heavier sections.
 *
 * The headline is the assembly move applied to type: the two lines approach
 * from opposite sides and lock flush against the same left edge as everything
 * else in the shell, while the frame opens from ~78vw toward full bleed.
 * Separate → move → align → lock, stated in words.
 *
 * ── TWO THINGS THIS GETS RIGHT THAT ARE EASY TO GET WRONG ────────────────
 *
 * The lines travel in PIXELS, not `xPercent`. Each line is a block-level span,
 * so it is as wide as the column — 1280px at 1440 — and a percentage offset is
 * a percentage of THAT, not of the words. `xPercent: 22` reads as a gentle
 * nudge and lands as a 280px shove that throws the heading out of the layout
 * entirely.
 *
 * The convergence has its OWN trigger, ending while the heading is still high
 * in the viewport. Scrubbing it against the whole section is the trap: this
 * section is mostly photograph, so `bottom top` is several screens below the
 * words, and the heading would only reach its final position long after the
 * reader had stopped looking at it. For almost the entire time it is legible
 * it would be sitting mid-slide, misaligned. The frame and the photograph keep
 * the long range, because a slow parallax is exactly what they want.
 */
export function LargeScale({ t }: { t: Dictionary }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6,
          },
        });

        tl.fromTo(
          "[data-ls-frame]",
          { scaleX: 0.78, borderRadius: 28 },
          { scaleX: 1, borderRadius: 0, ease: "none", duration: 1 },
          0,
        ).fromTo(
          "[data-ls-image]",
          { scale: 1.08 },
          { scale: 1, ease: "none", duration: 1 },
          0,
        );

        // Its own range, and a short one: the words are locked and flush by
        // the time the heading has risen to 45% of the viewport, which is
        // where a reader actually reads them.
        const lines = gsap.timeline({
          scrollTrigger: {
            trigger: "[data-ls-heading]",
            start: "top 88%",
            end: "top 45%",
            scrub: 0.5,
          },
        });

        lines
          .fromTo(
            "[data-ls-line='0']",
            { x: -72, opacity: 0.25 },
            { x: 0, opacity: 1, ease: "none", duration: 1 },
            0,
          )
          .fromTo(
            "[data-ls-line='1']",
            { x: 72, opacity: 0.25 },
            { x: 0, opacity: 1, ease: "none", duration: 1 },
            0,
          );

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
          lines.scrollTrigger?.kill();
          lines.kill();
          gsap.set("[data-ls-frame], [data-ls-image], [data-ls-line]", {
            clearProps: "all",
          });
        };
      });

      mm.add(MQ.belowDesktop, () => {
        const tween = gsap.fromTo(
          "[data-ls-image]",
          { scale: 1.06 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
            },
          },
        );
        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="imkoniyatlar" className="section-y [overflow-x:clip]">
      <div className="shell">
        <p className="t-label flex items-center gap-3 text-muted">
          <span className="tnum">{t.largeScale.index}</span>
          <span aria-hidden="true" className="opacity-40">/</span>
          <span>{t.largeScale.label}</span>
        </p>

        {/* Both lines start on the shell's left edge — the same line the
            label above and the lead below sit on. The indent the second line
            used to carry read as an accident rather than as a decision, and
            it fought the convergence that is meant to end flush. Colour is
            what separates the two statements; position is not. */}
        <h2 data-ls-heading className="t-h2 mt-8 md:mt-10">
          {t.largeScale.heading.map((line, i) => (
            <span
              key={line}
              data-ls-line={i}
              className={i === 1 ? "block text-blue" : "block"}
            >
              {line}
            </span>
          ))}
        </h2>

        <p className="t-lead mt-8 max-w-xl">{t.largeScale.text}</p>
      </div>

      <div className="mt-14 md:mt-20">
        <div data-ls-frame className="relative w-full origin-center overflow-hidden">
          <div data-ls-image className="origin-center">
            <Figure
              slot={IMAGES.project1}
              alt={t.alt["project-1"]}
              pendingLabel={t.media.pending}
              sizes="100vw"
              className="aspect-[4/5] w-full sm:aspect-[16/9] lg:aspect-[21/9]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}


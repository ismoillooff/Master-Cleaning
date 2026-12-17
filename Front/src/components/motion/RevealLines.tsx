"use client";

import { useRef, type ElementType } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";

type RevealLinesProps = {
  /** Each string is rendered as its own masked line. */
  lines: readonly string[];
  as?: ElementType;
  className?: string;
  /** "mount" for the hero intro, "scroll" for everything below the fold. */
  trigger?: "mount" | "scroll";
  delay?: number;
  /** Highlight the nth line (0-based) in brand blue. */
  accentLine?: number;
  /** For aria-labelledby — a heading that names its own section. */
  id?: string;
};

/**
 * Line-by-line mask reveal.
 *
 * Each line sits inside an `overflow:hidden` wrapper and is revealed by
 * translating the inner span — only `transform` and `opacity` animate, so
 * this stays on the compositor and never triggers layout.
 *
 * The wrapper reserves its final height from the first paint, so the reveal
 * cannot cause layout shift.
 */
export function RevealLines({
  lines,
  as: Tag = "h2",
  className = "",
  trigger = "scroll",
  delay = 0,
  accentLine,
  id,
}: RevealLinesProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const targets = gsap.utils.toArray<HTMLElement>("[data-line-inner]");
      if (!targets.length) return;

      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        gsap.set(targets, { yPercent: 108, opacity: 1 });

        const tween = gsap.to(targets, {
          yPercent: 0,
          duration: MOTION.dur.hero,
          ease: MOTION.ease.expo,
          stagger: MOTION.stagger.lines,
          delay,
          ...(trigger === "scroll"
            ? {
                scrollTrigger: {
                  trigger: root.current,
                  start: MOTION.trigger.start,
                  toggleActions: "play none none none",
                },
              }
            : {}),
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(targets, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [lines, trigger, delay] },
  );

  return (
    <Tag ref={root} id={id} className={className}>
      {lines.map((line, i) => (
        <span className="line-mask" key={`${line}-${i}`}>
          <span
            data-line-inner
            data-reveal-line
            className={
              i === accentLine ? "block text-blue" : "block"
            }
          >
            {line}
          </span>
        </span>
      ))}
    </Tag>
  );
}

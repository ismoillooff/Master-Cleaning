"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";

/**
 * The site's entire reveal vocabulary. Sections pick from this list; they do
 * not invent an effect of their own. That is what keeps eleven sections
 * feeling like one page instead of eleven experiments.
 */
export type RevealVariant = "up" | "left" | "right" | "scale" | "fade" | "clip";

type RevealProps = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  variant?: RevealVariant;
  delay?: number;
  /**
   * When set, children carrying `data-stagger` animate in sequence instead of
   * the wrapper animating as one block.
   */
  stagger?: number;
  /** Start the reveal later — for sections that need more scroll runway. */
  late?: boolean;
};

/** Desktop offsets. Mobile deliberately uses a smaller, vertical-only move. */
const FROM: Record<RevealVariant, gsap.TweenVars> = {
  up: { y: 44, opacity: 0 },
  left: { x: -90, opacity: 0 },
  right: { x: 90, opacity: 0 },
  scale: { scale: 0.97, opacity: 0 },
  fade: { opacity: 0 },
  // Wipe the element in from the bottom edge. Used for photography, where a
  // mask reveal reads as the image arriving rather than sliding.
  clip: { clipPath: "inset(100% 0% 0% 0%)" },
};

const TO: Partial<Record<RevealVariant, gsap.TweenVars>> = {
  clip: { clipPath: "inset(0% 0% 0% 0%)" },
};

const FROM_MOBILE: Record<RevealVariant, gsap.TweenVars> = {
  up: { y: 24, opacity: 0 },
  left: { y: 24, opacity: 0 },
  right: { y: 24, opacity: 0 },
  scale: { scale: 0.98, opacity: 0 },
  fade: { opacity: 0 },
  clip: { clipPath: "inset(100% 0% 0% 0%)" },
};

/**
 * Scroll-reveal wrapper with a variant per call site.
 *
 * The site deliberately does NOT fade-up every section — direction and
 * technique change with the section's layout so the page reads as
 * choreographed rather than templated.
 *
 * Horizontal movement is dropped on mobile: an 80px x-offset on a 360px
 * viewport causes overflow and reads as jitter, not motion.
 */
export function Reveal({
  children,
  as: Tag = "div",
  className = "",
  variant = "up",
  delay = 0,
  stagger,
  late = false,
}: RevealProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      if (!root.current) return;

      const targets = stagger
        ? gsap.utils.toArray<HTMLElement>("[data-stagger]", root.current)
        : [root.current];
      if (!targets.length) return;

      const mm = gsap.matchMedia();

      const build = (from: gsap.TweenVars) => {
        gsap.set(targets, { ...from, willChange: "transform, opacity" });

        const tween = gsap.to(targets, {
          ...(variant === "clip"
            ? TO.clip
            : { x: 0, y: 0, scale: 1, opacity: 1 }),
          duration: variant === "clip" ? 0.9 : MOTION.dur.section,
          ease: MOTION.ease.expo,
          delay,
          stagger: stagger ?? 0,
          clearProps: "willChange",
          scrollTrigger: {
            trigger: root.current,
            start: late ? MOTION.trigger.startLate : MOTION.trigger.start,
            toggleActions: "play none none none",
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(targets, { clearProps: "all" });
        };
      };

      mm.add(MQ.desktop, () => build(FROM[variant]));
      mm.add(MQ.belowDesktop, () => build(FROM_MOBILE[variant]));

      return () => mm.revert();
    },
    { scope: root, dependencies: [variant, delay, stagger, late] },
  );

  return (
    <Tag ref={root} className={className} data-reveal>
      {children}
    </Tag>
  );
}

"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP, registerGsap } from "@/lib/motion";

/**
 * Magnetic hover: the element drifts a few pixels toward the pointer.
 *
 * Gated to fine pointers — on touch there is no hover, and a magnetic offset
 * would only fight the tap target. Skipped under reduced motion.
 * Reserved for the two primary CTAs; used everywhere it becomes noise.
 */
export function Magnetic({
  children,
  strength = 0.28,
  className,
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const el = root.current;
      if (!el) return;

      const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (!canHover.matches || reduced.matches) return;

      const move = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3.out" });
      const moveY = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3.out" });

      const onMove = (event: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        move((event.clientX - (rect.left + rect.width / 2)) * strength);
        moveY((event.clientY - (rect.top + rect.height / 2)) * strength);
      };

      const onLeave = () => {
        move(0);
        moveY(0);
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);

      return () => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
      };
    },
    { scope: root, dependencies: [strength] },
  );

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}

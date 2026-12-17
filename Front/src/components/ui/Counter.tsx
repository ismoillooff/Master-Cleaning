"use client";

import { useRef } from "react";
import { gsap, useGSAP, registerGsap, MOTION, MQ } from "@/lib/motion";

/**
 * Count-up statistic.
 *
 * The final value is rendered in the HTML so crawlers and reduced-motion
 * users get the real number, and the element's width is reserved with
 * tabular numerals so counting never reflows the layout.
 */
export function Counter({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const root = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      registerGsap();
      const el = root.current?.querySelector<HTMLElement>("[data-count]");
      if (!el) return;

      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const state = { n: 0 };
        el.textContent = "0";

        const tween = gsap.to(state, {
          n: value,
          duration: 1.5,
          ease: MOTION.ease.out,
          onUpdate: () => {
            el.textContent = String(Math.round(state.n));
          },
          onComplete: () => {
            el.textContent = String(value);
          },
          scrollTrigger: {
            trigger: root.current,
            start: "top 88%",
            toggleActions: "play none none none",
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          el.textContent = String(value);
        };
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [value] },
  );

  return (
    <span ref={root} className={className}>
      <span data-count className="tnum">
        {value}
      </span>
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </span>
  );
}

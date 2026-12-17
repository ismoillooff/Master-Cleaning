"use client";

import { useRef, type ElementType } from "react";
import { gsap, useGSAP, registerGsap, MQ } from "@/lib/motion";
import { cx } from "@/lib/cx";

/**
 * A statement that gains emphasis word by word as the reader scrolls it.
 *
 * The only scrubbed TEXT effect on the site, and deliberately so: scrubbing
 * body copy makes reading feel like operating a machine. It is reserved for a
 * single short statement in the dark section, where the reader is not reading
 * for detail but taking in a claim.
 *
 * WHY OPACITY AND NOT COLOUR
 * The brief describes the words travelling from rgba(255,255,255,.22) to
 * white. Tweening `color` on twenty spans repaints text every frame; tweening
 * opacity on white type over the dark field is visually identical and stays on
 * the compositor. Accent words are painted blue up front and ride the same
 * opacity ramp, so they arrive with the rest rather than needing a second
 * animation.
 *
 * SPLITTING DISCIPLINE
 * Words, never characters, and only ever a short statement — a paragraph split
 * into hundreds of spans is a layout and accessibility cost with nothing to
 * show for it. The text stays one readable string to a screen reader because
 * the spans are inline and carry no roles.
 */
export function ScrollHighlightText({
  text,
  accent = [],
  as: Tag = "p",
  className,
  start = "top 82%",
  end = "top 42%",
}: {
  text: string;
  /** Words rendered in brand blue. Matched case-insensitively, punctuation ignored. */
  accent?: readonly string[];
  as?: ElementType;
  className?: string;
  start?: string;
  end?: string;
}) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      registerGsap();
      if (!root.current) return;
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const words = gsap.utils.toArray<HTMLElement>("[data-hl-word]", root.current!);
        if (!words.length) return;

        gsap.set(words, { opacity: 0.22 });

        const tween = gsap.to(words, {
          opacity: 1,
          ease: "none",
          stagger: 0.4,
          scrollTrigger: {
            trigger: root.current,
            start,
            end,
            scrub: 0.5,
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(words, { clearProps: "opacity" });
        };
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [text, start, end] },
  );

  const normalised = accent.map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, ""));

  return (
    <Tag ref={root} className={className}>
      {text.split(/\s+/).map((word, i) => {
        const bare = word.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, "");
        return (
          <span
            key={`${word}-${i}`}
            data-hl-word
            className={cx(
              "inline-block will-change-[opacity]",
              normalised.includes(bare) && "text-blue",
            )}
          >
            {word}
            {/* A real space, so the sentence still copies and reads correctly. */}
            {" "}
          </span>
        );
      })}
    </Tag>
  );
}

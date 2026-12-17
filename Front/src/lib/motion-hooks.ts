"use client";

import { useState, type RefObject } from "react";
import {
  gsap,
  ScrollTrigger,
  useGSAP,
  registerGsap,
  MOTION,
  MQ,
} from "@/lib/motion";

/**
 * Clean Master motion utilities.
 * ─────────────────────────────────────────────────────────────────────────
 * Five primitives cover every animated section on the site. Sections declare
 * intent with data-attributes and call a hook; they do not hand-roll
 * timelines. That is what keeps thirteen animated sections consistent, and
 * what makes "does it clean up on unmount" a question answered once.
 *
 * The site's signature move is SEPARATE → MOVE → ALIGN → LOCK: elements enter
 * displaced from their final position and assemble into exact alignment.
 * `useScrollAssembly` is that move.
 *
 * Every hook is wrapped in `gsap.matchMedia()`, so desktop, mobile and
 * `prefers-reduced-motion` each get their own behaviour and the whole lot
 * reverts cleanly.
 */

type Scope = RefObject<HTMLElement | null>;

const DIRECTION_OFFSET: Record<string, (d: number) => gsap.TweenVars> = {
  left: (d) => ({ x: -d }),
  right: (d) => ({ x: d }),
  up: (d) => ({ y: d }),
  down: (d) => ({ y: -d }),
};

/* ========================================================================== */
/* 1. SCROLL ASSEMBLY — the signature move                                    */
/* ========================================================================== */

/**
 * Elements carrying `data-assemble="left|right|up|down"` start displaced and
 * lock into their final layout position.
 *
 * Per-element overrides:
 *   data-assemble-d="140"   displacement in px (default 110)
 *   data-assemble-i="2"     explicit order in the stagger
 *
 * Mobile drops horizontal travel entirely — a 120px x-offset on a 390px
 * viewport is not motion, it is jitter, and it widens the document.
 */
export function useScrollAssembly(
  scope: Scope,
  {
    selector = "[data-assemble]",
    start = "top 80%",
    stagger = MOTION.stagger.cards,
    scrub = false,
  }: {
    selector?: string;
    start?: string;
    stagger?: number;
    /** Scrubbed assembly follows the wheel; triggered assembly plays once. */
    scrub?: boolean;
  } = {},
) {
  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      const build = (horizontal: boolean) => {
        const targets = gsap.utils.toArray<HTMLElement>(selector, scope.current!);
        if (!targets.length) return;

        const ordered = [...targets].sort(
          (a, b) =>
            Number(a.dataset.assembleI ?? 0) - Number(b.dataset.assembleI ?? 0),
        );

        ordered.forEach((el) => {
          const dir = el.dataset.assemble || "up";
          const distance = Number(el.dataset.assembleD ?? 110);
          const from = horizontal
            ? DIRECTION_OFFSET[dir]?.(distance) ?? { y: distance }
            : { y: Math.min(distance, 40) };
          gsap.set(el, { ...from, opacity: 0, scale: 0.97 });
        });

        const tween = gsap.to(ordered, {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          duration: MOTION.dur.cinematic,
          ease: MOTION.ease.expo,
          stagger,
          scrollTrigger: scrub
            ? {
                trigger: scope.current,
                start: "top 92%",
                end: "top 38%",
                scrub: 0.7,
              }
            : {
                trigger: scope.current,
                start,
                // NOT `toggleActions: "play none none none"`: that kills the trigger, so a later
                // refresh (fonts, images, restored scroll) can no longer fire
                // an entry that was missed. play-once semantics without the
                // self-destruct.
                toggleActions: "play none none none",
              },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(ordered, { clearProps: "all" });
        };
      };

      mm.add(MQ.desktop, () => build(true));
      mm.add(MQ.belowDesktop, () => build(false));

      return () => mm.revert();
    },
    { scope, dependencies: [selector, start, stagger, scrub] },
  );
}

/* ========================================================================== */
/* 2. IMAGE REVEAL — crop, never fade                                         */
/* ========================================================================== */

const CLIP_FROM: Record<string, string> = {
  left: "inset(0% 100% 0% 0%)",
  right: "inset(0% 0% 0% 100%)",
  up: "inset(100% 0% 0% 0%)",
  down: "inset(0% 0% 100% 0%)",
};

/**
 * Photography enters by crop, not by opacity. Elements carrying
 * `data-image-reveal="left|right|up|down"` are wiped in from that edge, and a
 * paired `[data-image-reveal-inner]` settles from 1.06 to 1 so the frame and
 * its contents move at different rates.
 */
export function useImageReveal(
  scope: Scope,
  { start = "top 82%" }: { start?: string } = {},
) {
  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const targets = gsap.utils.toArray<HTMLElement>(
          "[data-image-reveal]",
          scope.current!,
        );
        if (!targets.length) return;

        const tweens = targets.flatMap((el) => {
          const dir = el.dataset.imageReveal || "up";
          gsap.set(el, { clipPath: CLIP_FROM[dir] ?? CLIP_FROM.up });

          const frame = gsap.to(el, {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: MOTION.dur.cinematic,
            ease: MOTION.ease.expo,
            scrollTrigger: { trigger: el, start, toggleActions: "play none none none" },
          });

          const inner = el.querySelector<HTMLElement>("[data-image-reveal-inner]");
          if (!inner) return [frame];

          gsap.set(inner, { scale: 1.06 });
          return [
            frame,
            gsap.to(inner, {
              scale: 1,
              duration: 1.3,
              ease: MOTION.ease.out,
              scrollTrigger: { trigger: el, start, toggleActions: "play none none none" },
            }),
          ];
        });

        return () => {
          tweens.forEach((tw) => {
            tw.scrollTrigger?.kill();
            tw.kill();
          });
          gsap.set(targets, { clearProps: "clipPath" });
        };
      });

      return () => mm.revert();
    },
    { scope, dependencies: [start] },
  );
}

/* ========================================================================== */
/* 3. PARALLAX                                                                */
/* ========================================================================== */

/**
 * `data-parallax="10"` drifts the element ±10% of its height across the
 * section. Desktop only: on a phone the travel eats the small viewport and
 * costs more than the depth it buys.
 */
export function useParallax(scope: Scope) {
  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const targets = gsap.utils.toArray<HTMLElement>(
          "[data-parallax]",
          scope.current!,
        );
        if (!targets.length) return;

        const tweens = targets.map((el) => {
          const amount = Number(el.dataset.parallax ?? 8);
          return gsap.fromTo(
            el,
            { yPercent: amount },
            {
              yPercent: -amount,
              ease: "none",
              scrollTrigger: {
                trigger: scope.current,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.7,
              },
            },
          );
        });

        return () => {
          tweens.forEach((tw) => {
            tw.scrollTrigger?.kill();
            tw.kill();
          });
          gsap.set(targets, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope },
  );
}

/* ========================================================================== */
/* 4. PINNED STORY                                                            */
/* ========================================================================== */

/**
 * Tracks which step of a sticky story is active. Returns the index only —
 * the section owns its own presentation.
 *
 * Uses native `position: sticky` in the markup rather than a ScrollTrigger
 * pin: sticky cooperates with Lenis, survives resize without a refresh, and
 * degrades to a plain stacked list on mobile with no second code path.
 */
export function usePinnedStory(
  scope: Scope,
  {
    selector = "[data-story-step]",
    start = "top 58%",
    end = "bottom 58%",
    enabled = MQ.desktop,
  }: { selector?: string; start?: string; end?: string; enabled?: string } = {},
) {
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      mm.add(enabled, () => {
        const steps = gsap.utils.toArray<HTMLElement>(selector, scope.current!);
        const triggers: ScrollTrigger[] = steps.map((step, i) =>
          ScrollTrigger.create({
            trigger: step,
            start,
            end,
            onToggle: (self) => {
              if (self.isActive) setActive(i);
            },
          }),
        );
        return () => triggers.forEach((tr) => tr.kill());
      });

      return () => mm.revert();
    },
    { scope, dependencies: [selector, start, end, enabled] },
  );

  return active;
}

/* ========================================================================== */
/* 5. REVEAL — the quiet default                                              */
/* ========================================================================== */

/**
 * Plain entrance for labels, copy and list rows: rise and fade, nothing more.
 * Used in the sections the motion hierarchy marks LOW, where anything more
 * elaborate would compete with the sections that are meant to carry weight.
 */
export function useReveal(
  scope: Scope,
  {
    selector = "[data-reveal-el]",
    start = "top 84%",
    stagger = MOTION.stagger.tight,
    y = 24,
  }: { selector?: string; start?: string; stagger?: number; y?: number } = {},
) {
  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const targets = gsap.utils.toArray<HTMLElement>(selector, scope.current!);
        if (!targets.length) return;

        gsap.set(targets, { y, opacity: 0 });
        const tween = gsap.to(targets, {
          y: 0,
          opacity: 1,
          duration: MOTION.dur.section,
          ease: MOTION.ease.expo,
          stagger,
          scrollTrigger: { trigger: scope.current, start, toggleActions: "play none none none" },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(targets, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope, dependencies: [selector, start, stagger, y] },
  );
}

/* ========================================================================== */
/* 6. LINE GROWTH — divider rules that draw themselves                        */
/* ========================================================================== */

/**
 * Grows `[data-line]` rules from 0 to full width before the content they
 * frame arrives. Scale, not width, so no layout is touched.
 */
export function useLineGrow(
  scope: Scope,
  { start = "top 82%", stagger = 0.08 }: { start?: string; stagger?: number } = {},
) {
  useGSAP(
    () => {
      registerGsap();
      if (!scope.current) return;
      const mm = gsap.matchMedia();

      mm.add(MQ.motionOk, () => {
        const lines = gsap.utils.toArray<HTMLElement>("[data-line]", scope.current!);
        if (!lines.length) return;

        gsap.set(lines, { scaleX: 0, transformOrigin: "left center" });
        const tween = gsap.to(lines, {
          scaleX: 1,
          duration: 0.9,
          ease: MOTION.ease.expo,
          stagger,
          scrollTrigger: { trigger: scope.current, start, toggleActions: "play none none none" },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(lines, { clearProps: "all" });
        };
      });

      return () => mm.revert();
    },
    { scope, dependencies: [start, stagger] },
  );
}
